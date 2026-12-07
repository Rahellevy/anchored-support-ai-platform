/** Matches the backend's MessageSender enum. */
export type MessageSender = "Patient" | "Assistant";

/** One chat message (same shape as the backend's MessageDto). */
export interface ChatMessage {
  id: string;
  conversationId: string;
  sender: MessageSender;
  content: string;
  /** ISO date-time. */
  sentAt: string;
}

/** One row of the patient's own conversation list (the backend's ConversationListItemDto). */
export interface ConversationListItem {
  id: string;
  startedAt: string;
  lastMessageAt: string;
}

/** One row of a patient's conversation list on the therapist side (the backend's PatientConversationDto). */
export interface PatientConversation {
  id: string;
  startedAt: string;
  lastMessageAt: string;
  messageCount: number;
  openAlerts: number;
  /** True when the patient wrote something after the last review. */
  needsReview: boolean;
}

/** GET /api/therapists/patients/{patientId}/conversations (the backend's PatientConversationsResponse). */
export interface PatientConversations {
  patientId: string;
  patientName: string;
  conversations: PatientConversation[];
}

/** A conversation as a therapist reviews it (the backend's ConversationDetailDto). */
export interface ConversationDetail {
  id: string;
  patientId: string;
  patientName: string;
  messages: ChatMessage[];
  /** True when the therapist has reviewed it since the latest message. */
  reviewed: boolean;
  /** AI-generated summary. Empty until summaries are built. */
  summary: string;
}
