import { isAxiosError } from "axios";
import { mockAlerts } from "../mocks/alerts";
import {
  mockConversations,
  mockReviewedAt,
  mockTherapistPatients,
} from "../mocks/conversations";
import { simulateNetwork } from "../mocks/simulateNetwork";
import type {
  PatientConversation,
  PatientConversations,
} from "../types/conversation";
import type { Patient } from "../types/patient";
import { httpClient } from "./client";
import { USE_MOCKS } from "./mockMode";

/** Therapist endpoints (Endpoints/Therapist/TherapistEndpoints.cs). */
const ENDPOINTS = {
  MY_PATIENTS: "/therapists/me/patients",
  PATIENT_CONVERSATIONS: (patientId: string) =>
    `/therapists/patients/${patientId}/conversations`,
};

/** The signed-in therapist's patients, one row each (totals across all their conversations). */
export async function getMyPatients(): Promise<Patient[]> {
  if (USE_MOCKS) {
    await simulateNetwork();
    return mockTherapistPatients.map(({ id, name }) =>
      mockPatientRow(id, name),
    );
  }
  const { data } = await httpClient.get<Patient[]>(ENDPOINTS.MY_PATIENTS);
  return data;
}

/** One of the therapist's patients and their conversations, most recent first. Null if not their patient. */
export async function getPatientConversations(
  patientId: string,
): Promise<PatientConversations | null> {
  if (USE_MOCKS) {
    await simulateNetwork();
    const patient = mockTherapistPatients.find((p) => p.id === patientId);
    if (!patient) return null;
    return {
      patientId,
      patientName: patient.name,
      conversations: mockConversations
        .filter((c) => c.patientId === patientId && c.messages.length > 0)
        .map((c) => mockConversationRow(c.id))
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
    };
  }
  try {
    const { data } = await httpClient.get<PatientConversations>(
      ENDPOINTS.PATIENT_CONVERSATIONS(patientId),
    );
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

// ----- mock helpers: build rows the same way the backend does, from the mock conversations and alerts,
// so acknowledging an alert or reviewing a conversation in mock mode updates these screens too.

function mockConversationRow(conversationId: string): PatientConversation {
  const conversation = mockConversations.find((c) => c.id === conversationId)!;
  const { messages } = conversation;
  const reviewedAt = mockReviewedAt[conversationId] ?? null;
  return {
    id: conversationId,
    startedAt: messages[0].sentAt,
    lastMessageAt: messages[messages.length - 1].sentAt,
    messageCount: messages.length,
    openAlerts: mockAlerts.filter(
      (a) => a.conversationId === conversationId && a.status === "Open",
    ).length,
    needsReview: messages.some(
      (m) => m.sender === "Patient" && (!reviewedAt || m.sentAt > reviewedAt),
    ),
  };
}

function mockPatientRow(id: string, name: string): Patient {
  const weekAgo = Date.now() - 7 * 86_400_000;
  const conversations = mockConversations.filter((c) => c.patientId === id);
  const messages = conversations.flatMap((c) => c.messages);
  const rows = conversations.map((c) => mockConversationRow(c.id));
  const reviewedTimes = conversations
    .map((c) => mockReviewedAt[c.id])
    .filter((t): t is string => !!t);
  const openAlerts = mockAlerts.filter(
    (a) => a.patientId === id && a.status === "Open",
  );

  return {
    id,
    name,
    lastMessageAt:
      rows
        .map((r) => r.lastMessageAt)
        .sort()
        .at(-1) ?? null,
    messagesLast7Days: messages.filter(
      (m) => m.sender === "Patient" && Date.parse(m.sentAt) >= weekAgo,
    ).length,
    highFlags: openAlerts.filter((a) => a.severity === "High").length,
    medFlags: openAlerts.filter((a) => a.severity === "Medium").length,
    needsReview: rows.some((r) => r.needsReview),
    lastReviewedAt: reviewedTimes.sort().at(-1) ?? null,
  };
}
