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
