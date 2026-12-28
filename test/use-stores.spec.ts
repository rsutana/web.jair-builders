import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Permission, User, UserStore } from '~/types/api'

const MAIN: UserStore = { id: 1, code: 'MAIN', name: 'Main store', is_active: true }
const ANT: UserStore = { id: 2, code: 'ANT', name: 'Antipolo', is_active: true }
const OLD: UserStore = { id: 3, code: 'OLD', name: 'Old store', is_active: false }

function signIn(stores: UserStore[], permissions: Permission[] = ['view-reports']) {
  useAuthStore().setUser({ permissions, stores, has_several_stores: true } as User)
}

describe('useStores', () => {
  beforeEach(async () => {
    localStorage.clear()
    signIn([MAIN, ANT])
    await useStores().pick(null)
  })

  it('shows every store until one is picked, everywhere at once', async () => {
    const elsewhere = useStores()
    expect(elsewhere.storeId.value).toBeNull()
    expect(elsewhere.showsSeveral.value).toBe(true)

    await useStores().pick(2)

    expect(elsewhere.store.value).toEqual(ANT)
    expect(elsewhere.showsSeveral.value).toBe(false)
    expect(localStorage.getItem('store-picked')).toBe('2')
  })

  it('forgets a pick that is not a store of the next person on this device', async () => {
    await useStores().pick(2)
    signIn([MAIN, OLD])

    expect(useStores().storeId.value).toBeNull()
  })

  it.each([
    ['one store', [MAIN], ['view-reports']],
    ['no back office', [MAIN, ANT], ['use-pos', 'view-own-sales', 'transfer-stock']]
  ] as [string, UserStore[], Permission[]][])('has nothing to pick with %s', async (_why, stores, permissions) => {
    await useStores().pick(1)
    signIn(stores, permissions)

    expect(useStores().canPick.value).toBe(false)
    expect(useStores().storeId.value).toBeNull()
  })
})

describe('useStoreChoice', () => {
  beforeEach(async () => {
    signIn([MAIN, ANT, OLD])
    await useStores().pick(null)
  })

  it('asks under All stores', () => {
    const { chosen, mustChoose, isMissing, payload } = useStoreChoice()
    expect([mustChoose.value, isMissing.value, payload.value]).toEqual([true, true, {}])

    chosen.value = 2

    expect([isMissing.value, payload.value]).toEqual([false, { store_id: 2 }])
  })

  it('uses the picked store, or the only open one', async () => {
    await useStores().pick(2)
    expect(useStoreChoice().payload.value).toEqual({ store_id: 2 })
    expect(useStoreChoice().mustChoose.value).toBe(false)

    signIn([MAIN, OLD])
    expect(useStoreChoice().payload.value).toEqual({ store_id: 1 })
    expect(useStoreChoice().mustChoose.value).toBe(false)
  })
})

describe('useCounterStore', () => {
  it('is the only open store, and otherwise asked once per device', () => {
    signIn([MAIN, OLD], ['use-pos'])
    expect(useCounterStore().counter.value).toEqual(MAIN)

    signIn([MAIN, ANT], ['use-pos'])
    expect(useCounterStore().mustChoose.value).toBe(true)

    useCounterStore().choose(2)
    expect(useCounterStore().counter.value).toEqual(ANT)
    expect(useCounterStore().mustChoose.value).toBe(false)
  })
})

describe('store_id in useApi', () => {
  let base = ''

  beforeEach(async () => {
    base = useRuntimeConfig().public.apiBase as string
    signIn([MAIN, ANT])
    await useStores().pick(null)
  })

  it('is on download links only while a store is picked', async () => {
    expect(useApi().url('/reports/sales', { format: 'csv' })).toBe(`${base}/api/v1/reports/sales?format=csv`)
    expect(useApi().url('/x')).toBe(`${base}/api/v1/x`)

    await useStores().pick(2)

    expect(useApi().url('/reports/sales', { format: 'csv' })).toBe(`${base}/api/v1/reports/sales?store_id=2&format=csv`)
  })

  it('goes with every request, and one asked for by the caller wins', async () => {
    // Runs what useApi() does to each request, without sending it.
    const create = vi.spyOn($fetch, 'create').mockImplementation((defaults => async (_url: string, options: object) => {
      const context = { options: { headers: new Headers(), ...options } } as never
      await (defaults.onRequest as (context: never) => Promise<void>)(context)

      return (context as { options: { query: object } }).options.query
    }) as typeof $fetch.create)
    const api = useApi()
    expect(await api.get('/x', { page: 1 })).toEqual({ page: 1 })

    await useStores().pick(2)

    expect(await api.get('/x', { page: 1 })).toEqual({ store_id: 2, page: 1 })
    expect(await api.get('/x', { store_id: 1 })).toEqual({ store_id: 1 })
    create.mockRestore()
  })
})
