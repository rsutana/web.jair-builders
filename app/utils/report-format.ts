import type { ReportColumnType } from '~/types/api'

/** "TRF-MAIN-2026-00001": breaks at every dash when the column is narrow, so its column gets a width of its own. */
export function isDocumentNumber(value: unknown): boolean {
  return typeof value === 'string' && /^[A-Z]+(-[A-Z0-9]+)?-\d{4}-\d+$/.test(value)
}

/** Format a report cell by its column type; quantities carry the row's unit when present. */
export function formatCell(value: string | number | null | undefined, type: ReportColumnType, unit?: string | null): string {
  if (value === null || value === undefined || value === '') {
    return '—'
  }

  switch (type) {
    case 'money': return peso(value)
    case 'pct': return percent(Number(value))
    case 'qty': return qty(value, unit)
    case 'int': return new Intl.NumberFormat('en-PH').format(Number(value))
    default: return String(value)
  }
}
