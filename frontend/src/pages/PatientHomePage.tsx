import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CrisisHelp } from '../components/CrisisHelp'
import { PatientHeader } from '../components/PatientHeader'
import { useMyConversations, useStartConversation } from '../features/chat/useMyConversation'
import { useAuth } from '../hooks/useAuth'
import { formatDayTime } from '../utils/format'
import styles from './PatientHomePage.module.css'

/**
 * /patient: where a patient lands after logging in.
 * "New conversation" starts a fresh chat; earlier conversations are listed below it.
 */
export function PatientHomePage() {
    const navigate = useNavigate()
    const { user, logout } = useAuth()
    const { data: conversations = [], isPending } = useMyConversations()
    const start = useStartConversation()

    async function handleLogout() {
        await logout()
        navigate('/login', { replace: true })
    }

    function handleNewConversation() {
        start.mutate(user?.firstName ?? '', {
            onSuccess: ({ id }) => navigate(`/patient/chat/${id}`),
        })
    }

    return (
        <div className={styles.screen}>
            <title>Home · Anchored Support Services</title>
            <PatientHeader
                title="Anchored Support Services"
                actions={
                    <Button variant="outline" onClick={handleLogout}>
                        Log out
                    </Button>
                }
            />

            <main className={styles.main}>
                <Card>
                    <h1 className={styles.greeting}>Hi{user ? ` ${user.firstName}` : ''}</h1>
                    <p className={styles.lead}>Talk things through with the Anchored assistant between sessions.</p>

                    <Button onClick={handleNewConversation} disabled={start.isPending}>
                        New conversation
                    </Button>
                    {start.isError && (
                        <p className={styles.error} role="alert">
                            Could not start a conversation. Please try again.
                        </p>
                    )}
                </Card>

                {!isPending && conversations.length > 0 && (
                    <Card>
                        <h2 className={styles.listTitle}>Your conversations</h2>
                        <ul className={styles.list}>
                            {conversations.map((conversation) => (
                                <li key={conversation.id}>
                                    <Link to={`/patient/chat/${conversation.id}`} className={styles.listLink}>
                                        <span>Started {formatDayTime(conversation.startedAt)}</span>
                                        <span className={styles.muted}>Last message {formatDayTime(conversation.lastMessageAt)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}

                <CrisisHelp />
            </main>
        </div>
    )
}
