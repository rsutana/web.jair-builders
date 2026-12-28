import { describe, expect, it } from 'vitest'
import { groupByDay } from '~/utils/activity'

describe('groupByDay', () => {
  it('puts entries of one store day together, in list order', () => {
    const entries = [
      { at: '2026-12-19T23:30:00+08:00', number: 'c' },
      { at: '2026-12-19T00:10:00+08:00', number: 'b' },
      { at: '2026-12-18T23:50:00+08:00', number: 'a' }
    ]

    expect(groupByDay(entries).map(({ day, entries }) => [day, entries.map(({ number }) => number)]))
      .toEqual([['2026-12-19', ['c', 'b']], ['2026-12-18', ['a']]])
    expect(groupByDay([])).toEqual([])
  })

  it('marks where another month starts, also the same month of another year', () => {
    const at = ['2026-12-02', '2026-12-01', '2026-11-30', '2025-11-30'].map(day => ({ at: `${day}T09:00:00+08:00` }))

    expect(groupByDay(at).map(({ startsMonth }) => startsMonth)).toEqual([false, false, true, true])
  })
})
