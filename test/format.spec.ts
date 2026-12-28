import { describe, expect, it } from 'vitest'
import { dayHeading, peso, percent, qty, qtyNumber, signedQty, when } from '~/utils/format'

describe('peso', () => {
  it('formats pesos with two decimals and thousands separators', () => {
    expect(peso(4183.2)).toBe('₱4,183.20')
    expect(peso('22624')).toBe('₱22,624.00')
    expect(peso(0)).toBe('₱0.00')
    expect(peso(null)).toBe('₱0.00')
  })

  it('uses a true minus sign for negatives', () => {
    expect(peso(-15000)).toBe('−₱15,000.00')
  })
})

describe('quantities', () => {
  it('drops trailing zeros and keeps the unit', () => {
    expect(qtyNumber('96.500')).toBe('96.5')
    expect(qty(25, 'meter')).toBe('25 meter')
    expect(qty('2.500', 'kilo')).toBe('2.5 kilo')
    expect(qty(10)).toBe('10')
  })

  it('signs ledger quantities', () => {
    expect(signedQty(5, 'meter')).toBe('+5 meter')
    expect(signedQty(-2, 'piece')).toBe('−2 piece')
    expect(signedQty(0, 'bag')).toBe('0 bag')
  })
})

describe('percent', () => {
  it('rounds to one decimal and shows a dash for missing values', () => {
    expect(percent(14.04)).toBe('14.0%')
    expect(percent(null)).toBe('—')
    expect(percent(Number.NaN)).toBe('—')
  })
})

describe('when', () => {
  it('says Today for the same day and a date otherwise', () => {
    const now = new Date('2026-11-22T10:00:00')
    expect(when('2026-11-22T09:12:00', now)).toMatch(/^Today 09:12$/)
    expect(when('2026-11-21T17:40:00', now)).toContain('Nov 21')
    expect(when(null, now)).toBe('—')
  })
})

describe('dayHeading', () => {
  it('names the day in the store, not where the browser is', () => {
    const now = new Date('2026-12-27T17:00:00Z') // Already the 28th in Manila.
    expect(dayHeading('2026-12-28', now)).toBe('Today')
    expect(dayHeading('2026-12-27', now)).toBe('Yesterday')
    expect(dayHeading('2026-12-19', now)).toBe('Sat, Dec 19')
    expect(dayHeading('2025-12-19', now)).toBe('Fri, Dec 19, 2025')
  })
})
