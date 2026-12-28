import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), ensureCsrf: vi.fn() }))
mockNuxtImport('useApi', () => () => api)
// Nuxt has loaded the store with the real API by now: load it again, with this one.
vi.resetModules()

describe('signing in', async () => {
  const { useAuthStore } = await import('~/stores/auth')

  beforeEach(() => {
    api.post.mockReset().mockResolvedValue({ id: 1, permissions: ['use-pos'] })
  })

  it('never asks the API to remember a password, and forgets the last person’s lists', async () => {
    const { lookups } = useLookups()
    lookups.value = { permissions: { rows: [] } } as never

    await useAuthStore().login('ana', 'secret')

    expect(api.post).toHaveBeenCalledWith('/login', { login: 'ana', password: 'secret' })
    expect(lookups.value).toBeNull()
  })

  it('lets the employee decide on a phone', async () => {
    await useAuthStore().loginWithPin('0917 800 1122', '246813', false)

    expect(api.post).toHaveBeenCalledWith('/login/pin', { mobile: '0917 800 1122', pin: '246813', remember: false })
  })
})
