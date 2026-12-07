import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import {
  getConversation,
  markConversationReviewed,
} from "../api/conversations.ts";
import { patientKeys } from "./usePatients.ts";

/** Cache keys for conversations, shared by the therapist review page and the patient chat (useChat). */
export const conversationKeys = {
  /** Therapist review: the whole conversation + summary. */
  allForId: (conversationId: string) =>
    ["conversations", conversationId] as const,
  detail: (conversationId: string, startDate?: Date, endDate?: Date) =>
    [
      "conversations",
      conversationId,
      startDate?.toISOString(),
      endDate?.toISOString(),
    ] as const,
  /** Patient chat: just the messages, updated live. */
  messages: (conversationId: string) =>
    ["conversations", conversationId, "messages"] as const,
};

/** One conversation with its full transcript (null if it doesn't exist). */
export function useConversation(
  conversationId: string,
  startDate?: Date,
  endDate?: Date,
) {
  return useQuery({
    queryKey: conversationKeys.detail(conversationId, startDate, endDate),
    queryFn: () => getConversation(conversationId, startDate, endDate),
    placeholderData: keepPreviousData,
  });
}

/** Marks the conversation reviewed; the dashboard and the patient's conversation list update too. */
export function useMarkConversationReviewed(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markConversationReviewed(conversationId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: conversationKeys.allForId(conversationId),
        }),
        queryClient.invalidateQueries({ queryKey: patientKeys.all }), // dashboard + the patient's conversation list
      ]),
  });
}
