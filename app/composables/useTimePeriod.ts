import type { DayRange } from '~/utils/format'

export type TimePeriodName = 'last_7_days' | 'pay_period' | 'this_month' | 'last_month' | 'custom'

const PERIODS: { value: TimePeriodName, label: string }[] = [
  { value: 'last_7_days', label: 'Last 7 days' },
  { value: 'pay_period', label: 'Pay period' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' }
]

/**
 * Period of a time report, kept in the URL (`?period=pay_period`, or `?period=custom&from=…&to=…`), so
 * refresh, back and links work. The server decides which days a named period covers.
 */
export function useTimePeriod() {
  const route = useRoute()
  const text = (value: unknown) => typeof value === 'string' ? value : ''
  const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

  /** What the API gets; an unknown period or a half-written range means the last 7 days. */
  const query = computed<{ period: TimePeriodName, from?: string, to?: string }>(() => {
    const from = text(route.query.from)
    const to = text(route.query.to)

    if (route.query.period === 'custom' && isDay(from) && isDay(to)) {
      return { period: 'custom', from, to }
    }

    return { period: PERIODS.find(({ value }) => value === route.query.period)?.value ?? 'last_7_days' }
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

  function pick(value: TimePeriodName | null | undefined) {
    return go({ period: !value || value === 'last_7_days' ? undefined : value })
  }

  /** Days picked in the calendar; none goes back to the last 7 days. */
  function pickRange(range: DayRange | undefined) {
    return range ? go({ period: 'custom', ...range }) : pick(undefined)
  }

  return { periods: PERIODS, period, customRange, query, pick, pickRange }
}
