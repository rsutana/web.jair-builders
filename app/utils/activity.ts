export interface DayGroup<T> {
  /** YYYY-MM-DD, empty when unknown. */
  day: string
  /** Another month than the group before it; never on the first group. */
  startsMonth: boolean
  entries: T[]
}

/** Entries in list order, one group per day, so the date is written once. The API writes the store's time, so its day comes first. */
export function groupByDay<T extends { at: string | null }>(entries: T[]): DayGroup<T>[] {
  const groups: DayGroup<T>[] = []

  for (const entry of entries) {
    const day = entry.at?.slice(0, 10) ?? ''
    const last = groups.at(-1)

    if (last?.day === day) {
      last.entries.push(entry)
    } else {
      groups.push({ day, startsMonth: !!last && last.day.slice(0, 7) !== day.slice(0, 7), entries: [entry] })
    }
  }

  return groups
}
