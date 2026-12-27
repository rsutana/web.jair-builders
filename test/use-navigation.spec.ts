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

describe('useHasBackOffice', () => {
  it.each([
    ['a clerk', ['use-pos', 'view-own-sales', 'create-returns', 'quick-add-customers'], false],
    ['the owner', ['use-pos', 'view-own-sales', 'view-all-sales', 'view-reports', 'manage-settings'], true],
    ['a stock keeper', ['view-own-sales', 'manage-stock'], true]
  ])('for %s with %j is %s', (_who, permissions, expected) => {
    useAuthStore().setUser({ permissions } as User)

    expect(useHasBackOffice()).toBe(expected)
  })
})
