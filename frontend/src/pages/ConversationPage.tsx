import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../components/Button'
import { generateConversationSummary } from '../api/conversations'
import { Badge } from '../components/Badge'
import { Card } from '../components/Card'
import { PageHeader } from '../components/PageHeader'
import { useAlerts } from '../features/alerts/useAlerts'
import { FlagDetailsCard } from '../features/conversations/FlagDetailsCard'
import { Transcript } from '../features/conversations/Transcript'
import { useConversation } from '../features/conversations/useConversation'
import styles from '../features/conversations/conversations.module.css'
import { formatTimeRange, pluralize } from '../utils/format'

/**
 * /therapist/conversations/:conversationId: the original, unedited conversation for review,
 * with the flag details and review actions in the sidebar.
 */
export function ConversationPage() {
  const { conversationId = '' } = useParams()
  const { data: conversation, isPending } = useConversation(conversationId)
  const { data: allAlerts = [] } = useAlerts()
  const [summary, setSummary] = useState('')
  const [summaryError, setSummaryError] = useState('')
  const [isSummarizing, setIsSummarizing] = useState(false)

  async function handleGenerateSummary() {
    setIsSummarizing(true)
    setSummaryError('')
    try {
      setSummary(await generateConversationSummary(conversationId))
    } catch {
      setSummaryError('Could not generate the summary. Please try again.')
    } finally {
      setIsSummarizing(false)
    }
  }

  const backLink = (
    <Link to="/therapist" className={styles.backLink}>
      ← Your patients
    </Link>
  )

  if (isPending) return <p>Loading conversation…</p>
  if (!conversation) {
    return (
      <>
        {backLink}
        <Card>That conversation could not be found.</Card>
      </>
    )
  }

  const alerts = allAlerts.filter((alert) => alert.conversationId === conversation.id)
  // The sidebar shows the open alert if there is one, otherwise the most recent one.
  const mainAlert = alerts.find((alert) => alert.status === 'Open') ?? alerts[0] ?? null

  const { messages } = conversation
  const timeRange = messages.length > 0 ? formatTimeRange(messages[0].sentAt, messages[messages.length - 1].sentAt) : ''

  return (
    <>
      <title>{`Conversation – ${conversation.patientName} · Anchored Clinician Portal`}</title>

      {backLink}
      <PageHeader
        eyebrow="Original conversation · Unedited"
        title={timeRange}
        description={`${conversation.patientName} (synthetic) · ${pluralize(messages.length, 'message')} · Stored exactly as exchanged`}
      />

      <div className={styles.layout}>
        <Transcript messages={messages} alerts={alerts} />

        <aside className={styles.side}>
          <section className={styles.sideCard} aria-labelledby="summary-heading">
            <div className={styles.sideHead}><h2 id="summary-heading">AI conversation summary</h2></div>
            <p className={styles.auditNote}>Generate a concise, source-grounded overview for therapist review.</p>
            <Button onClick={handleGenerateSummary} disabled={isSummarizing || messages.length === 0}>
              {isSummarizing ? 'Summarizing…' : summary ? 'Regenerate Summary' : 'Generate Summary'}
            </Button>
            {summaryError && <p role="alert" className={styles.statusLine}>{summaryError}</p>}
            {summary && <div className={styles.summaryText} aria-live="polite"><Badge tone="pending">AI-generated · Verify against transcript</Badge><p>{summary}</p></div>}
          </section>
          <FlagDetailsCard alert={mainAlert} conversationId={conversation.id} reviewed={conversation.reviewed} />

          <p className={styles.auditNote}>Your viewing of this conversation is recorded in the audit log.</p>
        </aside>
      </div>
    </>
  )
}
