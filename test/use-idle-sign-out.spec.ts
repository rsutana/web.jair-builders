import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product, User } from '~/types/api'
import { ApiError } from '~/utils/api-error'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
const navigate = vi.hoisted(() => vi.fn())
mockNuxtImport('useApi', () => () => api)
mockNuxtImport('navigateTo', () => navigate)

const MINUTE = 60 * 1000
const Page = defineComponent({ setup: () => useIdleSignOut(), render: () => h('div') })

async function openAs(user: Partial<User>) {
  const page = await mountSuspended(Page)
  useAuthStore().setUser({ id: 2, name: 'Liza Santos', permissions: [], ...user } as unknown as User)
  await nextTick()

  return page
}

describe('useIdleSignOut', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    useAuthStore().clear()
    usePosStore().clear()
  })
  afterEach(() => vi.useRealTimers())

  it('signs out and empties the cart after 2 hours without activity', async () => {
    const page = await openAs({})
    usePosStore().lines.push({ product: { id: 1 } as Product, qty: 2, discount_pct: 0 })

    await vi.advanceTimersByTimeAsync(119 * MINUTE)
    expect(api.post).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2 * MINUTE)
    expect(api.post).toHaveBeenCalledWith('/logout')
    expect(useAuthStore().user).toBeNull()
    expect(usePosStore().isEmpty).toBe(true)
    expect(navigate).toHaveBeenCalledWith('/login')
    page.unmount()
  })

  it('signs out once, also when the server takes long to answer', async () => {
    api.post.mockReturnValue(new Promise(() => {}))
    const page = await openAs({})

    await vi.advanceTimersByTimeAsync(125 * MINUTE)

    expect(api.post).toHaveBeenCalledTimes(1)
    page.unmount()
  })

  it('starts over with every key or tap', async () => {
    const page = await openAs({})

    await vi.advanceTimersByTimeAsync(90 * MINUTE)
    window.dispatchEvent(new Event('keydown'))
    await vi.advanceTimersByTimeAsync(90 * MINUTE)

    expect(api.post).not.toHaveBeenCalled()
    page.unmount()
  })

  it('leaves someone alone who works in another tab', async () => {
    const page = await openAs({})

    await vi.advanceTimersByTimeAsync(90 * MINUTE)
    const newValue = String(Date.now())
    localStorage.setItem('last-active', newValue)
    window.dispatchEvent(new StorageEvent('storage', { key: 'last-active', newValue, storageArea: localStorage }))
    await vi.advanceTimersByTimeAsync(90 * MINUTE)

    expect(api.post).not.toHaveBeenCalled()
    page.unmount()
  })

  it('keeps an employee signed in on their phone', async () => {
    const page = await openAs({ signs_in_with_pin: true })

    await vi.advanceTimersByTimeAsync(300 * MINUTE)

    expect(api.post).not.toHaveBeenCalled()
    page.unmount()
  })

  it('counts a session that had already ended as signed out', async () => {
    api.post.mockRejectedValue(new ApiError('Unauthenticated.', 401))
    useAuthStore().setUser({ id: 2 } as User)

    await expect(useAuthStore().logout()).resolves.toBeUndefined()
    expect(useAuthStore().user).toBeNull()
  })
})
