import { isAxiosError } from 'axios'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent } from 'react'
import { Button } from '../../components/Button'
import { useRegisterUser } from '../../hooks/useUsers.ts'
import { type RegisterRequest, type Role, Roles, type User } from '../../types/auth.ts'
import { ROLE_LABELS } from '../../utils/roles'
import styles from './AddUserModal.module.css'

interface Props {
    isOpen: boolean
    onClose: () => void
    /** Called after the account is created (e.g. to show a status message on the page). */
    onCreated?: (user: User) => void
}

const EMPTY_FORM: RegisterRequest = { firstName: '', lastName: '', email: '', password: '', role: 'Patient' }

export const AddUserModal = ({ isOpen, onClose, onCreated }: Props) => {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const register = useRegisterUser()
    const [form, setForm] = useState<RegisterRequest>(EMPTY_FORM)

    // Open/close the native dialog when the prop changes.
    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (isOpen && !dialog.open) dialog.showModal()
        else if (!isOpen && dialog.open) dialog.close()
    }, [isOpen])

    // One handler for every field: each input's `name` matches a RegisterRequest property.
    const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setForm((prev) => ({ ...prev, [name]: value }))
    }

    // Clear the form and any error, so the next "Add user" starts fresh.
    const handleClose = () => {
        setForm(EMPTY_FORM)
        register.reset()
        onClose()
    }

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        register.mutate(form, {
            onSuccess: (user) => {
                onCreated?.(user)
                handleClose()
            },
        })
    }

    // Clicks on the backdrop land on the <dialog> itself; clicks inside land on its children.
    const handleBackdropClick = (e: MouseEvent<HTMLDialogElement>) => {
        if (e.target === dialogRef.current) handleClose()
    }

    return (
        <dialog
            ref={dialogRef}
            className={styles.dialog}
            onClose={handleClose} // Esc key
            onClick={handleBackdropClick}
            aria-labelledby="add-user-title"
        >
            <header className={styles.header}>
                <h2 id="add-user-title" className={styles.title}>
                    Add user
                </h2>
                <button type="button" className={styles.close} onClick={handleClose} aria-label="Close">
                    &times;
                </button>
            </header>

            <form onSubmit={handleSubmit}>
                <div className={styles.row}>
                    <div className={styles.field}>
                        <label htmlFor="add-user-firstname">First name</label>
                        <input
                            id="add-user-firstname"
                            name="firstName"
                            className={styles.input}
                            value={form.firstName}
                            onChange={handleChange}
                            autoComplete="off"
                            required
                        />
                    </div>
                    <div className={styles.field}>
                        <label htmlFor="add-user-lastname">Last name</label>
                        <input
                            id="add-user-lastname"
                            name="lastName"
                            className={styles.input}
                            value={form.lastName}
                            onChange={handleChange}
                            autoComplete="off"
                            required
                        />
                    </div>
                </div>

                <div className={styles.field}>
                    <label htmlFor="add-user-email">Email address</label>
                    <input
                        id="add-user-email"
                        name="email"
                        type="email"
                        className={styles.input}
                        value={form.email}
                        onChange={handleChange}
                        autoComplete="off"
                        required
                    />
                </div>

                <div className={styles.field}>
                    <label htmlFor="add-user-password">Temporary password</label>
                    <input
                        id="add-user-password"
                        name="password"
                        type="password"
                        className={styles.input}
                        value={form.password}
                        onChange={handleChange}
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />
                    <p className={styles.hint}>At least 8 characters, with upper and lower case, a number and a symbol.</p>
                </div>

                <div className={styles.field}>
                    <label htmlFor="add-user-role">Role</label>
                    <select id="add-user-role" name="role" className={styles.input} value={form.role} onChange={handleChange}>
                        {Roles.map((role: Role) => (
                            <option key={role} value={role}>
                                {ROLE_LABELS[role]}
                            </option>
                        ))}
                    </select>
                    {form.role === 'Admin' && (
                        <p className={styles.hint}>Administrators can manage every account. Only add people who need it.</p>
                    )}
                </div>

                {register.isError && (
                    <p className={styles.error} role="alert">
                        {errorMessage(register.error)}
                    </p>
                )}

                <div className={styles.actions}>
                    <Button type="button" variant="secondary" onClick={handleClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={register.isPending}>
                        {register.isPending ? 'Creating…' : 'Create account'}
                    </Button>
                </div>
            </form>
        </dialog>
    )
}

function errorMessage(error: unknown): string {
    if (isAxiosError(error)) {
        const errors = error.response?.data?.errors as Record<string, string[]> | undefined
        if (errors) return Object.values(errors).flat().join(' ')
        if (error.response?.status === 403) return 'Only administrators can create accounts.'
    }
    return 'The account could not be created. Please try again.'
}
