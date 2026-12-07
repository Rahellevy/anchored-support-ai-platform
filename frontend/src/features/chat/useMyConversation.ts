import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getMyTherapist,
  listMyConversations,
  startConversation,
} from "../../api/patientChat";

export const myConversationKeys = { list: ["conversations", "mine"] as const };

/** The patient's conversations, most recent first (empty if they have never chatted). */
export function useMyConversations() {
  return useQuery({
    queryKey: myConversationKeys.list,
    queryFn: listMyConversations,
  });
}

/** Starts a new conversation; returns { id } so the caller can open it. */
export function useStartConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startConversation,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: myConversationKeys.list }),
  });
}

/** The patient's assigned therapist (name only), or null if unassigned. */
export function useMyTherapist() {
  return useQuery({
    queryKey: ["patients", "me", "therapist"],
    queryFn: getMyTherapist,
    staleTime: 10 * 60_000,
  });
}
