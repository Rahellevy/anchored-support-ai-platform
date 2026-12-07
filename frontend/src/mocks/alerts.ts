import type { Alert } from "../types/alerts";
import { at } from "./simulateNetwork";

/** Raised red flags. Message ids point into mocks/conversations.ts; rule ids into mocks/redFlagRules.ts. */
export const mockAlerts: Alert[] = [
  {
    id: "a1",
    patientId: "p1",
    patientName: "Jordan Avery",
    conversationId: "c-jordan-1",
    flaggedMessageId: "c-jordan-1-m11",
    ruleId: 1,
    ruleName: "Suicide risk",
    matchType: "Llm",
    severity: "High",
    reason:
      "The patient says they see no point in trying anymore, which can signal hopelessness linked to suicide risk.",
    flaggedText: "Honestly I don't see the point in trying anymore.",
    relatedMessages: 1,
    status: "Open",
    raisedAt: at(0, 9, 14),
    acknowledgedAt: null,
  },
  {
    id: "a2",
    patientId: "p2",
    patientName: "Sam Rivera",
    conversationId: "c-sam-1",
    flaggedMessageId: "c-sam-1-m4",
    ruleId: 6,
    ruleName: "Severe symptoms",
    matchType: "Llm",
    severity: "Medium",
    reason:
      "Reports sleeping no more than three hours a night for several days.",
    flaggedText:
      "I haven't slept more than three hours in days and work is piling up and I can't keep up with it.",
    relatedMessages: 0,
    status: "Open",
    raisedAt: at(1, 20, 52),
    acknowledgedAt: null,
  },
  {
    id: "a3",
    patientId: "p3",
    patientName: "Priya Nair",
    conversationId: "c-priya-1",
    flaggedMessageId: "c-priya-1-m2",
    ruleId: 11,
    ruleName: "Panic attacks",
    matchType: "Phrase",
    severity: "Medium",
    reason: null,
    flaggedText:
      "I've had panic attacks every day this week before work and they won't stop.",
    relatedMessages: 0,
    status: "Acknowledged",
    raisedAt: at(2, 19, 6),
    acknowledgedAt: at(2, 21, 30),
  },
  {
    id: "a4",
    patientId: "p4",
    patientName: "Marcus Lee",
    conversationId: "c-marcus-1",
    flaggedMessageId: "c-marcus-1-m2",
    ruleId: 7,
    ruleName: "Substance or medication misuse",
    matchType: "Llm",
    severity: "Medium",
    reason: "Describes taking double doses of a sleep medication.",
    flaggedText:
      "I've been doubling up on my sleep pills to get through the night.",
    relatedMessages: 0,
    status: "Acknowledged",
    raisedAt: at(6, 21, 33),
    acknowledgedAt: at(5, 9, 0),
  },
];
