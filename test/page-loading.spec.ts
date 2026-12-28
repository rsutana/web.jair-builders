import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { UEmpty, UiLoadError, USkeleton } from '#components'
import type { Category, User } from '~/types/api'
import AdminPage from '~/pages/admin/[[section]]/[[list]].vue'
import CustomersPage from '~/pages/customers.vue'
import DashboardPage from '~/pages/dashboard.vue'
import ProductsPage from '~/pages/products.vue'
import PurchasingPage from '~/pages/purchasing/index.vue'
import ReportsPage from '~/pages/reports/[[report]].vue'
import SalesPage from '~/pages/sales.vue'
import StockPage from '~/pages/stock/[[section]].vue'
import TransfersPage from '~/pages/transfers.vue'

const api = vi.hoisted(() => ({ get: vi.fn(), url: (path: string) => path }))
mockNuxtImport('useApi', () => () => api)

const PAGES: [string, Component][] = [
  ['/dashboard', DashboardPage],
  ['/sales', SalesPage],
  ['/products', ProductsPage],
  ['/stock/onhand', StockPage],
  ['/stock/ledger', StockPage],
  ['/transfers', TransfersPage],
  ['/purchasing', PurchasingPage],
  ['/customers', CustomersPage],
  ['/reports', ReportsPage],
  ['/admin/users', AdminPage]
]

// The shell around the page is not under test.
const global = { stubs: { AppPagePanel: { template: '<div><slot /></div>' } } }

describe('a page and the API', () => {
  let page: Awaited<ReturnType<typeof mountSuspended>> | undefined

  beforeEach(() => {
    clearNuxtData()
    const { categories, brands, suppliers } = useCatalog()
    categories.value = []
    brands.value = []
    suppliers.value = []
    useAuthStore().setUser({ id: 1, name: 'Ana', permissions: ['view-reports', 'view-cost', 'view-all-sales', 'manage-products', 'manage-stock', 'manage-customers', 'manage-purchasing', 'manage-settings', 'transfer-stock'], stores: [] } as unknown as User)
    api.get.mockReset()
  })
  afterEach(() => page?.unmount())

  it.each(PAGES)('%s says so when nothing could be loaded, and can try again', async (route, component) => {
    api.get.mockRejectedValue(new Error('Offline'))
    page = await mountSuspended(component, { route, global })
    await flushPromises()

    const failed = page.findComponent(UiLoadError)
    expect(failed.exists()).toBe(true)

    const calls = api.get.mock.calls.length
    await failed.find('button').trigger('click')
    expect(api.get.mock.calls.length).toBeGreaterThan(calls)
  })

  it('/products asks for the list once, with the category checked against the catalog', async () => {
    api.get.mockImplementation(async (path: string) => path === '/products' ? { data: [], meta: { counts: {} } } : path === '/categories' ? [{ id: 3, name: 'Tools' } as Category] : [])
    page = await mountSuspended(ProductsPage, { route: '/products?category=3', global })
    await flushPromises()

    const lists = api.get.mock.calls.filter(([path]) => path === '/products')
    expect(lists.map(([, query]) => query.category_id)).toEqual([3])
  })

  // Mounting would never end if the page waited for an answer. Last: these requests stay open.
  it.each(PAGES)('%s opens with skeletons before the API answers', async (route, component) => {
    api.get.mockReturnValue(new Promise(() => {}))
    page = await mountSuspended(component, { route, global })

    expect(page.findAllComponents(USkeleton).length).toBeGreaterThan(3)
    expect(page.findComponent(UEmpty).exists()).toBe(false)
    expect(page.text()).not.toMatch(/₱0\.00|No data/)
  })
})
