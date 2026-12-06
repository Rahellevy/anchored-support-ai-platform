import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../components/Button'
import { PatientHeader } from '../components/PatientHeader'
import { ChatThread } from '../features/chat/ChatThread'
import { useMyTherapist } from '../features/chat/useMyConversation'
import { WhoCanSeeDialog } from '../features/chat/WhoCanSeeDialog'
import styles from '../features/chat/chat.module.css'

/**
 * /patient/chat/:conversationId: one of the patient's conversations with the AI assistant.
 * Reached from the patient home page ("New conversation" or the list of earlier ones).
 * The backend checks the conversation belongs to this patient (404 / hub error otherwise).
 */
export function PatientChatPage() {
    const { conversationId = '' } = useParams()
    const { data: therapist } = useMyTherapist()
    const [whoOpen, setWhoOpen] = useState(false)

    const therapistName = therapist?.name ?? null

    return (
        <div className={styles.screen}>
            <title>Chat · Anchored</title>

            <PatientHeader
                title="Anchored Assistant"
                subtitle="AI · not a person · not your therapist"
                actions={
                    <>
                        <Link to="/patient" className={styles.homeLink}>
                            Home
                        </Link>
                        <Button variant="outline" onClick={() => setWhoOpen(true)}>
                            Who can see this?
                        </Button>
                    </>
                }
            />

            {/* key: switching conversations starts a fresh thread (new hub group, new history) */}
            <ChatThread key={conversationId} conversationId={conversationId} therapistName={therapistName} />

            <WhoCanSeeDialog open={whoOpen} onClose={() => setWhoOpen(false)} therapistName={therapistName} />
        </div>
    )
}
