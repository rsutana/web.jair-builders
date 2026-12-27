import { describe, expect, it } from 'vitest'
import type { TimeEntry } from '~/types/api'

const entry = (id: number, work_date: string, employeeId?: number) => ({ id, work_date, employee: employeeId ? { id: employeeId } : undefined }) as TimeEntry

describe('groupTimeEntries', () => {
  it('writes each day once, per employee, in list order', () => {
    const groups = groupTimeEntries([entry(6, '2026-12-23', 1), entry(5, '2026-12-23', 1), entry(4, '2026-12-23', 2), entry(3, '2026-12-22', 1)])

    expect(groups.map(({ date, employee, entries }) => [date, employee?.id, entries.map(({ id }) => id)])).toEqual([
      ['2026-12-23', 1, [6, 5]], ['2026-12-23', 2, [4]], ['2026-12-22', 1, [3]]
    ])
  })

  it('works without employees, and without entries', () => {
    expect(groupTimeEntries([entry(2, '2026-12-23'), entry(1, '2026-12-23')])).toHaveLength(1)
    expect(groupTimeEntries([])).toEqual([])
  })
})

it('turns an API time into the value of a time field', () => {
  expect(toTimeInput('2026-12-27T17:05:42+08:00')).toBe('2026-12-27T17:05')
  expect(toTimeInput(null)).toBe('')
})

it.each([
  ['2026-12-27T17:10:00+08:00', 5], ['2026-12-27T09:00:00Z', -5], [null, 0]
])('phone clock %s is off by %s minutes', (device_time, expected) => {
  expect(clockDrift({ device_time, punched_at: '2026-12-27T17:05:00+08:00' })).toBe(expected)
})

describe('store time', () => {
  it('shows Manila time whatever zone the value or the phone has', () => {
    expect(clockTime('2026-12-23T16:58:00Z')).toBe('12:58 AM')
    expect(clockDateTime('2026-12-23T16:58:00Z')).toBe('Dec 24, 12:58 AM')
    expect(storeToday('2026-12-26T17:00:00Z')).toBe('Sunday, December 27')
    expect(clockTime(null)).toBe('—')
  })

  it('never moves a plain day', () => {
    expect(calendarDay('2026-12-23')).toBe('December 23, 2026')
    expect(calendarDay('2026-12-23', 'weekday')).toBe('Wed')
    expect(dayRange({ from: '2026-12-29', to: '2027-01-04' }).replace(/\s/g, ' ')).toBe('Dec 29, 2026 – Jan 4, 2027')
    expect(dayRange({ from: '2026-12-23', to: '2026-12-23' })).toBe('Dec 23, 2026')
  })

  it('writes hours and mobile numbers', () => {
    expect(hours(26.9)).toBe('26.90 hrs')
    expect(mobileNumber('09178001122')).toBe('0917 800 1122')
    expect(mobileNumber(null)).toBe('')
  })
})
