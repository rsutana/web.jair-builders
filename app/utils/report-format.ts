import type { ReportColumnType } from '~/types/api'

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
