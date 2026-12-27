import type { TimeEmployee, TimeEntry, TimePunch } from '~/types/api'

export interface TimeEntryGroup {
  key: string
  date: string
  employee?: TimeEmployee
  entries: TimeEntry[]
}

/** Entries in list order, one group per day and employee, so the date is written once. */
export function groupTimeEntries(entries: TimeEntry[]): TimeEntryGroup[] {
  const groups: TimeEntryGroup[] = []

  for (const entry of entries) {
    const key = `${entry.work_date}-${entry.employee?.id ?? 'me'}`
    const last = groups.at(-1)

    if (last?.key === key) {
      last.entries.push(entry)
    } else {
      groups.push({ key, date: entry.work_date, employee: entry.employee, entries: [entry] })
    }
  }

  return groups
}

/** For `<input type="datetime-local">`: the API writes the store's time first, "2026-12-27T17:00:00+08:00". */
export function toTimeInput(iso: string | null): string {
  return iso?.slice(0, 16) ?? ''
}

/** Whole minutes the phone's clock was ahead (+) or behind (−) the server's; 0 when unknown. */
export function clockDrift(punch: Pick<TimePunch, 'device_time' | 'punched_at'>): number {
  return punch.device_time ? Math.round((Date.parse(punch.device_time) - Date.parse(punch.punched_at)) / 60_000) : 0
}
