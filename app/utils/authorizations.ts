import type { OwnerAuthorization, RequiredAuthorization } from '~/types/api'

/**
 * Mirrors the server's matcher for UX only (the API re-checks): an authorization covers a
 * requirement when the action and subject match and each threshold is at least what is needed.
 */
export function covers(auth: OwnerAuthorization, need: RequiredAuthorization): boolean {
  if (auth.action !== need.action || auth.used_at) {
    return false
  }
  const context = auth.context ?? {}

  for (const key of ['product_id', 'sale_id'] as const) {
    if (need.context[key] !== undefined && context[key] !== need.context[key]) {
      return false
    }
  }

  for (const key of ['discount_pct', 'qty', 'amount'] as const) {
    const needed = need.context[key]

    if (needed !== undefined && (context[key] ?? -1) + 0.0001 < needed) {
      return false
    }
  }

  return new Date(auth.expires_at).getTime() > Date.now()
}

export function uncovered(required: RequiredAuthorization[], have: OwnerAuthorization[]): RequiredAuthorization[] {
  const pool = [...have]

  return required.filter((need) => {
    const index = pool.findIndex(auth => covers(auth, need))

    if (index === -1) {
      return true
    }
    pool.splice(index, 1)

    return false
  })
}
