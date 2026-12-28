import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '~/types/api'

const navigate = vi.hoisted(() => vi.fn())
mockNuxtImport('navigateTo', () => navigate)

const refuse = (body: object) => () => new Response(JSON.stringify(body), { status: 403, headers: { 'Content-Type': 'application/json' } })
registerEndpoint('/api/v1/temporary', refuse({ message: 'Choose your own first.', must_change_password: true }))
registerEndpoint('/api/v1/forbidden', refuse({ message: 'This action is unauthorized.' }))

describe('useApi', () => {
  beforeEach(() => {
    navigate.mockReset()
    useAuthStore().setUser({ id: 1, signs_in_with_pin: false } as User)
  })

  it.each([[false, '/account/password'], [true, '/account/pin']])('opens the page that replaces a temporary secret (PIN: %s)', async (signs_in_with_pin, page) => {
    useAuthStore().setUser({ id: 1, signs_in_with_pin } as User)

    await expect(useApi().get('/temporary')).rejects.toMatchObject({ status: 403 })
    expect(navigate).toHaveBeenCalledWith(page)
    expect(useAuthStore().user?.must_change_password).toBe(true)
  })

  it('stays on the page for an ordinary refusal', async () => {
    await expect(useApi().get('/forbidden')).rejects.toMatchObject({ status: 403 })
    expect(navigate).not.toHaveBeenCalled()
  })
})
