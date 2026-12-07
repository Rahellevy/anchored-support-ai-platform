import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DayPicker, type DateRange } from "react-day-picker";
import { generateConversationSummary } from "../api/conversations";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { PageHeader } from "../components/PageHeader";
import { useAlerts } from "../hooks/useAlerts.ts";
import { FlagDetailsCard } from "../features/conversations/FlagDetailsCard";
import { Transcript } from "../features/conversations/Transcript";
import { useConversation } from "../hooks/useConversation.ts";
import styles from "../features/conversations/conversations.module.css";
import "react-day-picker/style.css";
import { formatTimeRange, pluralize } from "../utils/format";

const today: Date = new Date();
const previousWeek: Date = new Date();
previousWeek.setDate(today.getDate() - 7);

const initialDate: DateRange = {
  from: previousWeek,
  to: today,
};

/**
 * /therapist/conversations/:conversationId: the original, unedited conversation for review,
 * with the flag details and review actions in the sidebar.
 */
export function ConversationPage() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>(
    initialDate,
  );
  const [month, setMonth] = useState<Date>(initialDate.from ?? new Date());

  const queryFrom =
    dateRange?.from && dateRange?.to ? dateRange.from : undefined;
  const queryTo = dateRange?.from && dateRange?.to ? dateRange.to : undefined;

  const { conversationId = "" } = useParams();
  const { data: conversation, isPending } = useConversation(
    conversationId,
    queryFrom,
    queryTo,
  );
  const { data: allAlerts = [] } = useAlerts();
  const [summary, setSummary] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [isSummarizing, setIsSummarizing] = useState(false);

  async function handleGenerateSummary() {
    setIsSummarizing(true);
    setSummaryError("");
    try {
      setSummary(await generateConversationSummary(conversationId));
    } catch {
      setSummaryError("Could not generate the summary. Please try again.");
    } finally {
      setIsSummarizing(false);
    }
  }

  // Back to this patient's conversations (or the dashboard until the conversation has loaded)
  const backLink = conversation ? (
    <Link
      to={`/therapist/patients/${conversation.patientId}`}
      className={styles.backLink}
    >
      ← {conversation.patientName}'s conversations
    </Link>
  ) : (
    <Link to="/therapist" className={styles.backLink}>
      ← Your patients
    </Link>
  );

  if (isPending) return <p>Loading conversation…</p>;
  if (!conversation) {
    return (
      <>
        {backLink}
        <Card>That conversation could not be found.</Card>
      </>
    );
  }

  const alerts = allAlerts.filter(
    (alert) => alert.conversationId === conversation.id,
  );
  // The sidebar shows the open alert if there is one, otherwise the most recent one.
  const mainAlert =
    alerts.find((alert) => alert.status === "Open") ?? alerts[0] ?? null;

  const { messages } = conversation;
  const timeRange =
    messages.length > 0
      ? formatTimeRange(
          messages[0].sentAt,
          messages[messages.length - 1].sentAt,
        )
      : "";

  return (
    <>
      <title>{`Conversation – ${conversation.patientName} · Anchored Clinician Portal`}</title>

      {backLink}
      <PageHeader
        eyebrow="Original conversation · Unedited"
        title={timeRange}
        description={`${conversation.patientName} (synthetic) · ${pluralize(messages.length, "message")} · Stored exactly as exchanged`}
      />

      <div className={styles.layout}>
        <Transcript messages={messages} alerts={alerts} />

        <aside className={styles.side}>
          <div className={styles.calendarCard}>
            <DayPicker
              mode="range"
              selected={dateRange}
              onSelect={setDateRange}
              month={month}
              onMonthChange={setMonth}
            />
          </div>

          <section
            className={styles.sideCard}
            aria-labelledby="summary-heading"
          >
            <div className={styles.sideHead}>
              <h2 id="summary-heading">AI conversation summary</h2>
            </div>
            <p className={styles.auditNote}>
              Generate a concise, source-grounded overview for therapist review.
            </p>
            <Button
              onClick={handleGenerateSummary}
              disabled={isSummarizing || messages.length === 0}
            >
              {isSummarizing
                ? "Summarizing…"
                : summary
                  ? "Regenerate Summary"
                  : "Generate Summary"}
            </Button>
            {summaryError && (
              <p role="alert" className={styles.statusLine}>
                {summaryError}
              </p>
            )}
            {summary && (
              <div className={styles.summaryText} aria-live="polite">
                <Badge tone="pending">
                  AI-generated · Verify against transcript
                </Badge>
                <p>{summary}</p>
              </div>
            )}
          </section>

          <FlagDetailsCard
            alert={mainAlert}
            conversationId={conversation.id}
            reviewed={conversation.reviewed}
          />

          <p className={styles.auditNote}>
            Your viewing of this conversation is recorded in the audit log.
          </p>
        </aside>
      </div>
    </>
  );
}
