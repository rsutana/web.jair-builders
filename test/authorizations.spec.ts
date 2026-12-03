import { describe, expect, it } from 'vitest'
import type { OwnerAuthorization, RequiredAuthorization } from '~/types/api'
import { covers, uncovered } from '~/utils/authorizations'

const future = new Date(Date.now() + 60_000).toISOString()

function auth(overrides: Partial<OwnerAuthorization>): OwnerAuthorization {
  return { id: 1, number: 'AUTH-1', action: 'discount_over_limit', action_label: '', reason: 'x', context: { product_id: 5, discount_pct: 10 }, amount: null, expires_at: future, used_at: null, created_at: null, ...overrides }
}

function need(overrides: Partial<RequiredAuthorization>): RequiredAuthorization {
  return { action: 'discount_over_limit', action_label: '', message: '', context: { product_id: 5, discount_pct: 10 }, amount: null, ...overrides }
}

describe('covers', () => {
  it('matches the same action, product and an equal or higher threshold', () => {
    expect(covers(auth({}), need({}))).toBe(true)
    expect(covers(auth({}), need({ context: { product_id: 5, discount_pct: 15 } }))).toBe(false)
    expect(covers(auth({}), need({ context: { product_id: 6, discount_pct: 10 } }))).toBe(false)
    expect(covers(auth({}), need({ action: 'over_stock' }))).toBe(false)
  })

  it('ignores expired and used authorizations', () => {
    expect(covers(auth({ expires_at: new Date(Date.now() - 1000).toISOString() }), need({}))).toBe(false)
    expect(covers(auth({ used_at: future }), need({}))).toBe(false)
  })
})

describe('uncovered', () => {
  it('uses each authorization once', () => {
    const required = [need({}), need({})]

    expect(uncovered(required, [auth({})])).toHaveLength(1)
    expect(uncovered(required, [auth({ id: 1 }), auth({ id: 2 })])).toHaveLength(0)
  })
})
