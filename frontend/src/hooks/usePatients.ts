import { useQuery } from "@tanstack/react-query";
import { getMyPatients, getPatientConversations } from "../api/patients.ts";

export const patientKeys = {
  /** Prefix for everything below: invalidate it to refresh all patient screens. */
  all: ["patients"] as const,
  mine: ["patients", "mine"] as const,
  conversations: (patientId: string) =>
    ["patients", patientId, "conversations"] as const,
};

/** The signed-in therapist's patients (cached; shared by the dashboard and the alerts sidebar). */
export function useMyPatients() {
  return useQuery({ queryKey: patientKeys.mine, queryFn: getMyPatients });
}

/** One patient's conversations, for /therapist/patients/:patientId. */
export function usePatientConversations(patientId: string) {
  return useQuery({
    queryKey: patientKeys.conversations(patientId),
    queryFn: () => getPatientConversations(patientId),
  });
}
