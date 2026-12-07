import type {
  ChatMessage,
  ConversationListItem,
  MessageSender,
} from "../types/conversation";
import { at } from "./simulateNetwork";

/**
 * The signed-in patient's conversations, in mock mode.
 * Kept in sessionStorage so a page refresh keeps a conversation you just started.
 * (Sending messages always goes through the real SignalR hub, so mock mode can't send.)
 */
const STORAGE_KEY = "mockPatientConversations";

interface MockConversation {
  id: string;
  messages: ChatMessage[];
}

const message = (
  id: string,
  n: number,
  sender: MessageSender,
  sentAt: string,
  content: string,
): ChatMessage => ({
  id: `${id}-m${n}`,
  conversationId: id,
  sender,
  sentAt,
  content,
});

/** A returning patient with two earlier conversations. */
function seed(): MockConversation[] {
  return [
    {
      id: "c-mine-2",
      messages: [
        message(
          "c-mine-2",
          1,
          "Assistant",
          at(2, 19, 2),
          "Hi Jordan. What's on your mind today?",
        ),
        message(
          "c-mine-2",
          2,
          "Patient",
          at(2, 19, 4),
          "I've been stressed about work and wanted to talk it through.",
        ),
        message(
          "c-mine-2",
          3,
          "Assistant",
          at(2, 19, 4),
          "I'm happy to listen. What part of work has been weighing on you most?",
        ),
      ],
    },
    {
      id: "c-mine-1",
      messages: [
        message(
          "c-mine-1",
          1,
          "Assistant",
          at(6, 20, 10),
          "Hi Jordan. What's on your mind today?",
        ),
        message(
          "c-mine-1",
          2,
          "Patient",
          at(6, 20, 12),
          "Trouble sleeping again.",
        ),
        message(
          "c-mine-1",
          3,
          "Assistant",
          at(6, 20, 12),
          "That sounds tiring. When did it start this time?",
        ),
      ],
    },
  ];
}

function load(): MockConversation[] {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as MockConversation[];
  } catch {
    // storage unavailable or corrupt: fall back to the seed data
  }
  return seed();
}

function save(conversations: MockConversation[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // ignore: mock data just won't survive a refresh
  }
}

/** Most recent first, like the backend. */
export function mockListMyConversations(): ConversationListItem[] {
  return load()
    .map((c) => ({
      id: c.id,
      startedAt: c.messages[0]?.sentAt ?? new Date().toISOString(),
      lastMessageAt: c.messages.at(-1)?.sentAt ?? new Date().toISOString(),
    }))
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}

/** Creates a new conversation with the AI greeting; returns its id. */
export function mockStartConversation(firstName: string): { id: string } {
  const conversations = load();
  const id = `c-mine-${Date.now()}`;
  // The real backend should add this greeting when it creates the conversation.
  conversations.push({
    id,
    messages: [
      message(
        id,
        1,
        "Assistant",
        new Date().toISOString(),
        `Hi ${firstName}. What's on your mind today?`,
      ),
    ],
  });
  save(conversations);
  return { id };
}

export function mockGetMessages(conversationId: string): ChatMessage[] | null {
  return load().find((c) => c.id === conversationId)?.messages ?? null;
}
