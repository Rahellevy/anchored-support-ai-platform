import { Link, useParams } from 'react-router-dom'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { PageHeader } from '../components/PageHeader'
import { usePatientConversations } from '../features/patients/usePatients'
import conversationStyles from '../features/conversations/conversations.module.css'
import styles from '../features/patients/patients.module.css'
import { formatDayTime, pluralize } from '../utils/format'

/**
 * /therapist/patients/:patientId: one patient's conversations, most recent first.
 * "Open" goes to the existing conversation review page.
 */
export function PatientConversationsPage() {
    const { patientId = '' } = useParams()
    const { data, isPending } = usePatientConversations(patientId)

    const backLink = (
        <Link to="/therapist" className={conversationStyles.backLink}>
            ← Your patients
        </Link>
    )

    if (isPending) return <p>Loading conversations…</p>
    if (!data) {
        return (
            <>
                {backLink}
                <Card>That patient could not be found.</Card>
            </>
        )
    }

    const { patientName, conversations } = data

    return (
        <>
            <title>{`${patientName} · Anchored Clinician Portal`}</title>
            {backLink}
            <PageHeader
                title={patientName}
                description={`Synthetic patient · ${pluralize(conversations.length, 'conversation')}`}
            />

            <section className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                    <tr>
                        <th scope="col">Started</th>
                        <th scope="col">Last message</th>
                        <th scope="col">Messages</th>
                        <th scope="col">Open alerts</th>
                        <th scope="col">Review status</th>
                        <th scope="col">
                            <span className="visually-hidden">Actions</span>
                        </th>
                    </tr>
                    </thead>
                    <tbody>
                    {conversations.length === 0 ? (
                        <tr>
                            <td className={styles.empty} colSpan={6}>
                                No conversations yet.
                            </td>
                        </tr>
                    ) : (
                        conversations.map((conversation) => (
                            <tr key={conversation.id}>
                                <td>{formatDayTime(conversation.startedAt)}</td>
                                <td>{formatDayTime(conversation.lastMessageAt)}</td>
                                <td>{conversation.messageCount}</td>
                                <td>
                                    {conversation.openAlerts > 0 ? (
                                        <Badge tone="danger">{conversation.openAlerts} open</Badge>
                                    ) : (
                                        <Badge tone="neutral">None</Badge>
                                    )}
                                </td>
                                <td>
                                    {conversation.needsReview ? (
                                        <Badge tone="pending">New messages</Badge>
                                    ) : (
                                        <Badge tone="success">Reviewed</Badge>
                                    )}
                                </td>
                                <td>
                                    <Button variant="outline" to={`/therapist/conversations/${conversation.id}`}>
                                        Open
                                    </Button>
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </section>
        </>
    )
}
