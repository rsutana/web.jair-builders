import type { DayListRow } from '~/components/customers/DayList.vue'
import type { CustomerActivity, CustomerInvoice } from '~/types/api'

export function activityRow({ at, number, label, amount, is_voided }: CustomerActivity): DayListRow {
  return {
    at,
    number,
    label,
    amount,
    look: is_voided ? 'voided' : amount < 0 ? 'credit' : undefined,
    note: is_voided ? { text: 'Voided', tone: 'error' } : undefined
  }
}

/** The amount is what is still owed, or the total of a paid invoice. */
export function invoiceRow({ at, number, due_date, days_late, total, balance_due }: CustomerInvoice): DayListRow {
  const due = due_date ? `Due ${calendarDay(due_date, 'short')}` : 'No due date'

  if (!balance_due) {
    return { at, number, label: due, amount: total, look: 'settled', note: { text: 'Paid', tone: 'success' } }
  }

  return {
    at,
    number,
    label: balance_due < total ? `${due} · ${peso(total - balance_due)} paid` : due,
    amount: balance_due,
    note: days_late ? { text: `${days_late} ${days_late === 1 ? 'day' : 'days'} late`, tone: 'warning' } : undefined
  }
}

/** Oldest first, like payments are applied. */
export function invoiceRows(invoices: CustomerInvoice[]): DayListRow[] {
  return [...invoices].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '')).map(invoiceRow)
}
