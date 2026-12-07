import type { Role, User } from '../types/auth.ts'
import { homePathFor } from './homePath.ts'

const userWith = (...roles: Role[]): User => ({ id: 'u1', email: 'u1@test.com', firstName: 'Test', lastName: 'User', roles })

describe('homePathFor', () => {
    it.each([
        ['Admin', '/admin'],
        ['Therapist', '/therapist'],
        ['Patient', '/patient'],
    ] as const)('sends a %s to %s', (role, path) => {
        expect(homePathFor(userWith(role))).toBe(path)
    })

    it('picks the highest-priority portal when a user has several roles', () => {
        expect(homePathFor(userWith('Patient', 'Admin'))).toBe('/admin')
    })

    it('returns null for a user with no role', () => {
        expect(homePathFor(userWith())).toBeNull()
    })
})
