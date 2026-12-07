import { isAxiosError } from "axios";
import {
  mockGetMessages,
  mockListMyConversations,
  mockStartConversation,
} from "../mocks/patientChat";
import { simulateNetwork } from "../mocks/simulateNetwork";
import type { ChatMessage, ConversationListItem } from "../types/conversation";
import { httpClient } from "./client";
import { USE_MOCKS } from "./mockMode";

/**
 * The signed-in patient's conversations. A patient can have any number of them.
 * Sending messages is NOT here: that goes through the SignalR hub (features/chat/chatTransport.ts).
 */

/** GET /api/patients/conversations → most recent first; empty if the patient has never chatted. */
export const listMyConversations = async (): Promise<
  ConversationListItem[]
> => {
  if (USE_MOCKS) {
    await simulateNetwork();
    return mockListMyConversations();
  }
  const { data } = await httpClient.get<ConversationListItem[]>(
    "/patients/conversations",
  );
  return data;
};

/**
 * POST /api/patients/conversations → { id }. Always creates a new conversation.
 * `firstName` is only used by the mock greeting.
 */
export const startConversation = async (
  firstName: string,
): Promise<{ id: string }> => {
  if (USE_MOCKS) {
    await simulateNetwork();
    return mockStartConversation(firstName);
  }
  const { data } = await httpClient.post<{ id: string }>(
    "/patients/conversations",
  );
  return data;
};

/** Messages in the conversation, oldest first. */
export const getMessages = async (
  conversationId: string,
): Promise<ChatMessage[]> => {
  if (USE_MOCKS) {
    await simulateNetwork();
    const messages = mockGetMessages(conversationId);
    if (!messages) throw new Error("Conversation not found.");
    return messages;
  }
  const { data } = await httpClient.get<ChatMessage[]>(
    `/patients/conversations/${conversationId}/messages`,
  );
  return data;
};

/** The patient's assigned therapist, for "your therapist, Dr. ..., can read this". */
export const getMyTherapist = async (): Promise<{ name: string } | null> => {
  if (USE_MOCKS) {
    await simulateNetwork();
    return { name: "Dr. Morgan Hale" };
  }
  try {
    const { data } = await httpClient.get<{ name: string }>(
      "/patients/me/therapist",
    );
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null; // no therapist assigned yet
    throw error;
  }
};
