import type { DayRange } from '~/utils/format'

/**
 * Period pills plus "Custom range", kept in the URL (`?period=mtd`, or `?period=custom&from=…&to=…`), so
 * refresh, back and links work. `fallback` is the period of a bare URL. The server decides which days a
 * named period covers.
 */
export function usePeriodQuery<Name extends string>(periods: { value: Name, label: string, icon?: string }[], fallback: NoInfer<Name>) {
  const route = useRoute()
  const text = (value: unknown) => typeof value === 'string' ? value : ''
  const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

  /** What the API gets; an unknown period or a half-written range means the fallback. */
  const query = computed<{ period: Name | 'custom', from?: string, to?: string }>(() => {
    const from = text(route.query.from)
    const to = text(route.query.to)

    if (route.query.period === 'custom' && isDay(from) && isDay(to)) {
      return { period: 'custom', from, to }
    }

    return { period: periods.find(({ value }) => value === route.query.period)?.value ?? fallback }
  })
  const period = computed(() => query.value.period)
  /** The picked days, only while they are the period. */
  const customRange = computed<DayRange | undefined>(() => {
    const { from, to } = query.value

    return from && to ? { from, to } : undefined
  })

  function go(change: Record<string, string | undefined>) {
    const { period: _period, from: _from, to: _to, ...rest } = route.query

    return navigateTo({ path: route.path, query: { ...rest, ...change } })
  }

  function pick(value: Name | 'custom' | null | undefined) {
    return go({ period: !value || value === fallback ? undefined : value })
  }

  /** Days picked in the calendar; none goes back to the fallback. */
  function pickRange(range: DayRange | undefined) {
    return range ? go({ period: 'custom', ...range }) : pick(undefined)
  }

  return { periods, period, customRange, query, pick, pickRange }
}
