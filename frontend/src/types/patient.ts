/**
 * One row of the therapist dashboard. Same shape as the backend's PatientSummaryDto (DTOs/ProfileDtos.cs).
 * Totals are across all of the patient's conversations; the conversations themselves are listed
 * on /therapist/patients/:patientId.
 */
export interface Patient {
  id: string;
  name: string;
  /** ISO date-time of the latest message, or null if the patient has never chatted. */
  lastMessageAt: string | null;
  /** Messages the patient sent in the last 7 days. */
  messagesLast7Days: number;
  /** Open (unacknowledged) alerts by severity. */
  highFlags: number;
  medFlags: number;
  /** True when any conversation has patient messages newer than its last review. */
  needsReview: boolean;
  lastReviewedAt: string | null;
}
