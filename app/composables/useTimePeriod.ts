export type TimePeriodName = 'last_7_days' | 'pay_period' | 'this_month' | 'last_month' | 'custom'

/** Same icons as the periods of the reports. */
const PERIODS: { value: TimePeriodName, label: string, icon: string }[] = [
  { value: 'last_7_days', label: 'Last 7 days', icon: 'i-lucide-calendar-range' },
  { value: 'pay_period', label: 'Pay period', icon: 'i-lucide-banknote' },
  { value: 'this_month', label: 'This month', icon: 'i-lucide-calendar-days' },
  { value: 'last_month', label: 'Last month', icon: 'i-lucide-history' }
]

/** Period of a time report, kept in the URL. */
export function useTimePeriod() {
  return usePeriodQuery(PERIODS, 'last_7_days')
}
