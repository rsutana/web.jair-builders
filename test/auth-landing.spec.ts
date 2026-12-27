import { describe, expect, it } from 'vitest'
import type { User } from '~/types/api'

describe('auth landing pages', () => {
  it.each([
    ['the owner', ['use-pos', 'view-reports', 'use-time-clock'], '/dashboard'],
    ['a clerk', ['use-pos', 'view-own-sales'], '/pos'],
    ['an employee', ['use-time-clock'], '/my']
  ])('sends %s to their page', (_who, permissions, expected) => {
    const auth = useAuthStore()
    auth.setUser({ permissions } as User)

    expect(auth.landingRoute()).toBe(expected)
  })

  it.each([[true, '/account/pin'], [false, '/account/password']])('PIN sign-in %s replaces the temporary secret on %s', (signs_in_with_pin, expected) => {
    const auth = useAuthStore()
    auth.setUser({ signs_in_with_pin } as User)

    expect(auth.newSecretRoute).toBe(expected)
  })
})
