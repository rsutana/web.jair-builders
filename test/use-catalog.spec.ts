import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '~/types/api'

const api = vi.hoisted(() => ({ get: vi.fn() }))
mockNuxtImport('useApi', () => () => api)

describe('useCatalog', () => {
  beforeEach(() => {
    const { categories, brands, suppliers } = useCatalog()
    categories.value = []
    brands.value = []
    suppliers.value = []
    useAuthStore().setUser({ permissions: ['manage-products'] } as User)
    api.get.mockReset().mockImplementation(async (path: string) => [{ id: 1, name: path }])
  })

  it('asks for all lists at once, and once for everyone who asks meanwhile', async () => {
    const loads = [useCatalog().load(), useCatalog().load()]
    expect(api.get.mock.calls.flat()).toEqual(['/categories', '/brands', '/suppliers'])

    await Promise.all(loads)
    await useCatalog().load()
    expect(api.get).toHaveBeenCalledTimes(3)
    expect(useCatalog().suppliers.value).toHaveLength(1)
  })

  it('can be tried again after a failure, for what is still missing', async () => {
    api.get.mockImplementation(async (path: string) => {
      if (path === '/brands') throw new Error('Offline')

      return [{ id: 1 }]
    })
    await expect(useCatalog().load()).rejects.toThrow('Offline')

    api.get.mockReset().mockResolvedValue([{ id: 2 }])
    await useCatalog().load()
    expect(api.get.mock.calls).toEqual([['/brands']])
  })
})
