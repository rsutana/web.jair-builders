import { describe, expect, it } from 'vitest'
import type { CustomerInvoice } from '~/types/api'
import { activityRow, invoiceRow, invoiceRows } from '~/utils/customer-rows'

function invoice(changes: Partial<CustomerInvoice> = {}): CustomerInvoice {
  return { id: 1, number: 'INV-1', at: '2026-11-25T09:40:00+08:00', date: '2026-11-25', due_date: '2026-12-25', days_late: 0, total: 6272, balance_due: 6272, ...changes }
}

describe('invoiceRow', () => {
  it('shows what is owed and when it is due', () => {
    expect(invoiceRow(invoice())).toMatchObject({ label: 'Due Dec 25', amount: 6272, note: undefined })
  })

  it('says what was paid and how late the rest is', () => {
    expect(invoiceRow(invoice({ balance_due: 1272, days_late: 3 })))
      .toMatchObject({ label: 'Due Dec 25 · ₱5,000.00 paid', amount: 1272, note: { text: '3 days late', tone: 'warning' } })
    expect(invoiceRow(invoice({ days_late: 1 })).note?.text).toBe('1 day late')
  })

  it('shows the total of a paid invoice', () => {
    expect(invoiceRow(invoice({ balance_due: 0 }))).toMatchObject({ amount: 6272, look: 'settled', note: { text: 'Paid', tone: 'success' } })
  })
})

describe('invoiceRows', () => {
  it('puts the oldest first', () => {
    const rows = invoiceRows([invoice({ number: 'new', at: '2026-12-28T09:12:00+08:00' }), invoice({ number: 'old' })])
    expect(rows.map(({ number }) => number)).toEqual(['old', 'new'])
  })
})

describe('activityRow', () => {
  it('tells payments and voided sales apart', () => {
    const sale = { at: null, number: 'INV-1', label: 'Cash', amount: 336, is_voided: false }

    expect(activityRow(sale)).toMatchObject({ look: undefined, note: undefined })
    expect(activityRow({ ...sale, amount: -5000 }).look).toBe('credit')
    expect(activityRow({ ...sale, is_voided: true })).toMatchObject({ look: 'voided', note: { text: 'Voided' } })
  })

  it('names the store only when asked', () => {
    const sale = { at: '2026-12-28T09:12:00+08:00', number: 'INV-1', label: 'Cash', amount: 1, is_voided: false, store: 'Antipolo' } as Parameters<typeof activityRow>[0]

    expect(activityRow(sale).label).toBe('Cash')
    expect(activityRow(sale, true).label).toBe('Cash · Antipolo')
  })
})
