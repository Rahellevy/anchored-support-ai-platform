import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr'
import type { ChatMessage } from '../../types/conversation'

/**
 * Live chat over SignalR (the backend's ChatHub at /hubs/chat).
 *
 * Chat is always transported through the authenticated SignalR hub. Demo accounts are
 * fictional seeded users, but chat messages and AI replies are persisted by the backend.
 */
export interface ChatTransport {
  /** Connect if needed, then subscribe this tab to one conversation's messages. */
  join(conversationId: string): Promise<void>
  /** Resolves once the server has saved the message and the AI reply. */
  send(conversationId: string, content: string): Promise<void>
  /** Called for every new message in a joined conversation. Returns an unsubscribe function. */
  onMessage(listener: (message: ChatMessage) => void): () => void
  /** Called after an automatic reconnect (rejoin + refetch there). Returns an unsubscribe function. */
  onReconnected(listener: () => void): () => void
}

// ---------- Real: SignalR ----------

const connection = new HubConnectionBuilder()
  .withUrl('/hubs/chat') // same origin, so the auth cookie is sent automatically
  .withAutomaticReconnect()
  .build()

const messageListeners = new Set<(message: ChatMessage) => void>()
const reconnectListeners = new Set<() => void>()
connection.on('ReceiveMessage', (message: ChatMessage) => messageListeners.forEach((listener) => listener(message)))
connection.onreconnected(() => reconnectListeners.forEach((listener) => listener()))

let starting: Promise<void> | null = null

/** Safe to call repeatedly (React StrictMode runs effects twice in development). */
function ensureConnected(): Promise<void> {
  if (connection.state === HubConnectionState.Connected) return Promise.resolve()
  starting ??= connection.start().finally(() => (starting = null))
  return starting
}

const signalRTransport: ChatTransport = {
  async join(conversationId) {
    await ensureConnected()
    await connection.invoke('JoinConversation', conversationId)
  },
  async send(conversationId, content) {
    await ensureConnected()
    await connection.invoke('SendMessage', conversationId, content)
  },
  onMessage(listener) {
    messageListeners.add(listener)
    return () => messageListeners.delete(listener)
  },
  onReconnected(listener) {
    reconnectListeners.add(listener)
    return () => reconnectListeners.delete(listener)
  },
}

export const chatTransport: ChatTransport = signalRTransport
