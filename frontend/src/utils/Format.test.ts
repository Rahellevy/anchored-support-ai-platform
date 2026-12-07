import { formatDay, formatTimeRange, initials, pluralize } from './format.ts'

describe('pluralize', () => {
    it('uses the singular for exactly one', () => {
        expect(pluralize(1, 'conversation')).toBe('1 conversation')
    })

    it('adds an "s" for zero and for more than one', () => {
        expect(pluralize(0, 'alert')).toBe('0 alerts')
        expect(pluralize(4, 'alert')).toBe('4 alerts')
    })
})

describe('initials', () => {
    it('takes the first letter of the first two names, upper-cased', () => {
        expect(initials('jordan avery')).toBe('JA')
    })

    it('ignores extra spaces and names after the second', () => {
        expect(initials('  Mary  Jane Watson ')).toBe('MJ')
    })
})

describe('formatDay', () => {
    // Local times (no "Z"), so the tests don't depend on the machine's time zone
    const now = new Date('2026-12-06T15:00:00')

    it('says Today and Yesterday for the last two days', () => {
        expect(formatDay('2026-12-06T08:00:00', now)).toBe('Today')
        expect(formatDay('2026-12-05T23:59:00', now)).toBe('Yesterday')
    })

    it('uses the weekday within the last week', () => {
        expect(formatDay('2026-12-02T10:00:00', now)).toBe('Wed')
    })

    it('uses month and day for anything older', () => {
        expect(formatDay('2026-11-20T10:00:00', now)).toBe('Nov 20')
    })
})

describe('formatTimeRange', () => {
    it('drops the first AM/PM when both times share it', () => {
        expect(formatTimeRange('2026-11-20T09:02:00', '2026-11-20T09:17:00')).toBe('Nov 20, 9:02–9:17 AM')
    })

    it('keeps both when the range crosses noon', () => {
        expect(formatTimeRange('2026-11-20T11:50:00', '2026-11-20T12:10:00')).toBe('Nov 20, 11:50 AM–12:10 PM')
    })
})
