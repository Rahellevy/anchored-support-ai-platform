import { useState } from "react";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { SeverityBadge } from "../../components/SeverityBadge";
import type { Alert } from "../../types/alerts";
import { formatDayTime, pluralize } from "../../utils/format";
import { detectedByLabel } from "../alerts/labels";
import { useAcknowledgeAlert } from "../../hooks/useAlerts.ts";
import { useMarkConversationReviewed } from "../../hooks/useConversation.ts";
import styles from "./conversations.module.css";

/**
 * Sidebar card: details of the flag on this conversation, plus the two review actions.
 * `alert` is null when the conversation has no flag; the review button still shows.
 */
interface FlagDetailsCardProps {
  alert: Alert | null;
  conversationId: string;
  reviewed: boolean;
}

export function FlagDetailsCard({
  alert,
  conversationId,
  reviewed,
}: FlagDetailsCardProps) {
  const acknowledge = useAcknowledgeAlert();
  const markReviewed = useMarkConversationReviewed(conversationId);
  const [statusMessage, setStatusMessage] = useState("");

  const isOpen = alert?.status === "Open";

  return (
    <section
      className={
        alert ? `${styles.sideCard} ${styles.flagCard}` : styles.sideCard
      }
      aria-labelledby="flag-heading"
    >
      <div className={styles.sideHead}>
        <h2 id="flag-heading">{alert ? "Flag details" : "Review"}</h2>
        {alert && (
          <Badge tone={isOpen ? "pending" : "success"}>{alert.status}</Badge>
        )}
      </div>

      {alert && (
        <dl className={styles.details}>
          <dt>Severity</dt>
          <dd>
            <SeverityBadge severity={alert.severity} />
          </dd>

          <dt>Rule</dt>
          <dd>{alert.ruleName}</dd>

          <dt>Detected by</dt>
          <dd>{detectedByLabel(alert)}</dd>

          {alert.reason && (
            <>
              <dt>Reason</dt>
              <dd>{alert.reason}</dd>
            </>
          )}

          <dt>Message</dt>
          <dd>
            {formatDayTime(alert.raisedAt)}
            {alert.relatedMessages > 0 &&
              `, plus ${pluralize(alert.relatedMessages, "related message")}`}
          </dd>
        </dl>
      )}

      {alert && (
        <Button
          fullWidth
          className={styles.actionButton}
          disabled={!isOpen || acknowledge.isPending}
          onClick={() =>
            acknowledge.mutate(alert.id, {
              onSuccess: () => setStatusMessage("Flag acknowledged."),
            })
          }
        >
          {isOpen ? "Acknowledge flag" : "Flag acknowledged"}
        </Button>
      )}

      <Button
        variant="outline"
        fullWidth
        className={styles.actionButton}
        disabled={reviewed || markReviewed.isPending}
        onClick={() =>
          markReviewed.mutate(undefined, {
            onSuccess: () =>
              setStatusMessage("Conversation marked as reviewed."),
          })
        }
      >
        {reviewed ? "Conversation reviewed" : "Mark conversation reviewed"}
      </Button>

      {/* role="status" makes screen readers announce the result of the action */}
      <p className={styles.statusLine} role="status">
        {statusMessage}
      </p>
    </section>
  );
}
