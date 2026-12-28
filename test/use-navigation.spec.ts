import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { User } from '~/types/api'

// These pages need a signed-in user and the API: only their path matters here.
const route = vi.hoisted(() => ({ path: '/' }))
mockNuxtImport('useRoute', () => () => route)

describe('useNavigation', () => {
  beforeAll(() => {
    useAuthStore().setUser({ permissions: ['view-reports', 'manage-products', 'manage-stock', 'manage-settings'] } as User)
  })

  it.each([
    ['/stock', ['/stock']],
    ['/stock/ledger', ['/stock']],
    ['/admin/lists/units', ['/admin']],
    ['/reports/gross-profit', ['/reports']],
    ['/stocktake', []]
  ])('on %s highlights %j', (path, expected) => {
    route.path = path

    expect(useNavigation().items.value.filter(item => item.active).map(item => item.to)).toEqual(expected)
  })
})

describe('useNavigation for an employee', () => {
  beforeAll(() => {
    useAuthStore().setUser({ permissions: ['use-time-clock'], signs_in_with_pin: true } as User)
  })

  it.each([
    ['/my', 'Dashboard'],
    ['/my/time-clock', 'Time Clock']
  ])('has two pages and on %s highlights only %s', (path, expected) => {
    route.path = path
    const { items } = useNavigation()

    expect(items.value.map(item => item.to)).toEqual(['/my', '/my/time-clock'])
    expect(items.value.filter(item => item.active).map(item => item.label)).toEqual([expected])
  })

  it('leaves the Owner, who may use the time clock too, with one Dashboard', () => {
    useAuthStore().setUser({ permissions: ['use-time-clock', 'view-reports'], signs_in_with_pin: false } as User)

    expect(useNavigation().items.value.map(item => item.to)).toEqual(['/dashboard', '/reports'])
  })
})

describe('useNavigation with branches', () => {
  it.each([[true, ['/transfers']], [false, []]])('shows Transfers when the company has several stores (%s)', (has_several_stores, expected) => {
    useAuthStore().setUser({ permissions: ['transfer-stock'], has_several_stores } as User)

    expect(useNavigation().items.value.map(item => item.to)).toEqual(expected)
  })
})

describe('useHasBackOffice', () => {
  it.each([
    ['a clerk', ['use-pos', 'view-own-sales', 'create-returns', 'quick-add-customers'], false],
    ['a clerk who sends goods', ['use-pos', 'view-own-sales', 'transfer-stock'], false],
    ['the owner', ['use-pos', 'view-own-sales', 'view-all-sales', 'view-reports', 'manage-settings'], true],
    ['a stock keeper', ['view-own-sales', 'manage-stock'], true]
  ])('for %s with %j is %s', (_who, permissions, expected) => {
    useAuthStore().setUser({ permissions } as User)

    expect(useHasBackOffice()).toBe(expected)
  })
})
