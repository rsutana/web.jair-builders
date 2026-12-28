const pesoFormatter = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** ₱4,183.20 — negative amounts as −₱150.00 (true minus sign). */
export function peso(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0)
  const text = '₱' + pesoFormatter.format(Math.abs(value))

  return value < 0 ? '−' + text : text
}

/** 2.5, 10, 96.5 — at most 3 decimals, no trailing zeros. */
export function qtyNumber(qty: number | string | null | undefined): string {
  const value = Math.round(Number(qty ?? 0) * 1000) / 1000

  return Number.isInteger(value) ? String(value) : String(value)
}

/** Quantities always carry their unit: "25 meter", "2.5 kilo". */
export function qty(amount: number | string | null | undefined, unit?: string | null): string {
  const text = qtyNumber(amount)

  return unit ? `${text} ${unit}` : text
}

/** Signed quantity for ledgers: "+5 meter", "−2 piece". */
export function signedQty(amount: number | string, unit?: string | null): string {
  const value = Number(amount)
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''

  return sign + qty(Math.abs(value), unit)
}

export function percent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—'
  }

  return value.toFixed(digits) + '%'
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
const timeFormatter = new Intl.DateTimeFormat('en-PH', { hour: '2-digit', minute: '2-digit', hour12: false })
const dateFormatter = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })

/** "Today 09:12", "Nov 21, 17:40". */
export function when(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) {
    return '—'
  }
  const date = new Date(iso)
  const sameDay = date.toDateString() === now.toDateString()

  return sameDay ? `Today ${timeFormatter.format(date)}` : dateTimeFormatter.format(date)
}

export function shortDate(iso: string | null | undefined): string {
  return iso ? dateFormatter.format(new Date(iso)) : '—'
}

/** "1 product", "3 products". */
export function productCount(count: number | undefined): string {
  return `${count ?? 0} ${count === 1 ? 'product' : 'products'}`
}

// The time clock and customer activity always show the store's time, whatever the phone is set to.
const STORE_TIME_ZONE = 'Asia/Manila'
const clockFormatter = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: STORE_TIME_ZONE })
const clockDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: STORE_TIME_ZONE })
const todayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: STORE_TIME_ZONE })
// Swedish writes dates as YYYY-MM-DD.
const plainDayFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: STORE_TIME_ZONE })
const dayHeadingFormatters = {
  thisYear: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }),
  otherYear: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}
const calendarDayFormatters = {
  long: new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
  short: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
  weekday: new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' })
}
const dayRangeFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** First and last day, both included, as plain days (YYYY-MM-DD). */
export interface DayRange {
  from: string
  to: string
}

/** "09:17 PM" */
export function clockTime(iso: string | null | undefined): string {
  return iso ? clockFormatter.format(new Date(iso)) : '—'
}

/** "Dec 24, 12:58 AM" */
export function clockDateTime(iso: string | null | undefined): string {
  return iso ? `${clockDateFormatter.format(new Date(iso))}, ${clockTime(iso)}` : '—'
}

/** Heading over the entries of one plain day (YYYY-MM-DD): "Today", "Yesterday", "Sat, Dec 19", "Sat, Dec 20, 2025". */
export function dayHeading(day: string, now: Date = new Date()): string {
  const today = plainDayFormatter.format(now)
  const date = new Date(`${day}T00:00:00Z`)
  const daysAgo = (Date.parse(`${today}T00:00:00Z`) - date.getTime()) / 86_400_000

  if (daysAgo === 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'

  return dayHeadingFormatters[day.slice(0, 4) === today.slice(0, 4) ? 'thisYear' : 'otherYear'].format(date)
}

/** "Sunday, December 27" */
export function storeToday(iso: string): string {
  return todayFormatter.format(new Date(iso))
}

/** A plain day (YYYY-MM-DD) has no time zone: "December 23, 2026", "Dec 23" or "Wed". */
export function calendarDay(day: string, style: keyof typeof calendarDayFormatters = 'long'): string {
  return calendarDayFormatters[style].format(new Date(`${day}T00:00:00Z`))
}

/** "Dec 21 – 27, 2026", "Dec 29, 2026 – Jan 4, 2027", or the one day. */
export function dayRange({ from, to }: DayRange): string {
  return dayRangeFormatter.formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`))
}

/** "26.91 hrs" */
export function hours(value: number | null | undefined): string {
  return `${(value ?? 0).toFixed(2)} hrs`
}

/** "0917 800 1122" */
export function mobileNumber(mobile: string | null | undefined): string {
  return mobile ? mobile.replace(/^(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3') : ''
}
