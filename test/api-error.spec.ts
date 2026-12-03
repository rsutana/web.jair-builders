import { describe, expect, it } from 'vitest'
import { ApiError, toApiError } from '~/utils/api-error'

function fetchError(status: number, data: Record<string, unknown>) {
  return { response: { status }, statusCode: status, data }
}

describe('toApiError', () => {
  it('keeps validation messages per field', () => {
    const error = toApiError(fetchError(422, { message: 'Invalid', errors: { login: ['Username or password is incorrect.'] } }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.isValidation).toBe(true)
    expect(error.field('login')).toBe('Username or password is incorrect.')
    expect(error.field('password')).toBeUndefined()
  })

  it('exposes lock time and required owner authorizations', () => {
    const required = [{ action: 'over_stock', action_label: 'Sold over stock', message: 'x', context: { product_id: 1, qty: 3 }, amount: null }]
    const error = toApiError(fetchError(423, { message: 'Locked', retry_after: 300, required_authorizations: required }))

    expect(error.isLocked).toBe(true)
    expect(error.retryAfter).toBe(300)
    expect(error.requiredAuthorizations).toHaveLength(1)
  })

  it('explains a network failure and a server error in plain words', () => {
    expect(toApiError(new TypeError('fetch failed')).message).toContain('Can’t reach the server')
    expect(toApiError(fetchError(500, {})).message).toContain('Something went wrong')
  })

  it('returns an ApiError unchanged', () => {
    const original = new ApiError('x', 409)

    expect(toApiError(original)).toBe(original)
  })
})
