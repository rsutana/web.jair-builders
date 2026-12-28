import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import type { User } from '~/types/api'
import AdminPage from '~/pages/admin/[[section]]/[[list]].vue'
import CustomersPage from '~/pages/customers.vue'
import ProductsPage from '~/pages/products.vue'
import SalesPage from '~/pages/sales.vue'
import StockPage from '~/pages/stock/[[section]].vue'
import TimeRecordsPage from '~/pages/time-records.vue'
import TransfersPage from '~/pages/transfers.vue'

const api = vi.hoisted(() => ({ get: vi.fn(), url: (path: string) => path }))
mockNuxtImport('useApi', () => () => api)

const at = '2026-12-21T08:00:00+08:00'
const cement = { id: 7, sku: 'CEM-1', name: 'Portland Cement', unit: 'piece', category: { name: 'Cement' }, brand: null, qty_available: 5, qty_on_hand: 5, qty_reserved: 0, qty_damaged: 0, reorder_level: 1, selling: { price: 285, is_store_price: false }, has_store_prices: false, stock_status: 'in_stock', stores: [], average_cost: 245, margin_pct: 14, stock_value: 1225 }
const list = (row: object) => ({ data: [row], meta: { total: 1, last_page: 1, per_page: 50, counts: {}, first_day: '2026-12-21', last_day: '2026-12-21', total_hours: 4, break_hours: 0, missing_count: 0 } })

const PAGES: { route: string, page: Component, path: string, answer: unknown, press: string, detail: string, title: string }[] = [
  { route: '/products', page: ProductsPage, path: '/products', answer: list(cement), press: 'tbody tr', detail: '/products/7', title: 'Portland Cement' },
  { route: '/stock/onhand', page: StockPage, path: '/products', answer: list(cement), press: '[aria-label="Adjust Portland Cement"]', detail: '/products/7', title: 'Adjust Portland Cement' },
  { route: '/sales', page: SalesPage, path: '/sales', answer: list({ id: 3, number: 'INV-3', display_status: 'paid', payment_method_label: 'Cash', total: 10, created_at: at, customer: { name: 'Walk-in' } }), press: 'tbody tr', detail: '/sales/3', title: 'INV-3' },
  { route: '/transfers', page: TransfersPage, path: '/transfers', answer: list({ id: 4, number: 'TRF-4', status: 'in_transit', status_label: 'In transit', from_store: { name: 'Main' }, to_store: { name: 'Antipolo' }, sent_by: 'Ana', line_count: 1, has_missing: false, created_at: at }), press: 'tbody tr', detail: '/transfers/4', title: 'TRF-4' },
  { route: '/customers', page: CustomersPage, path: '/customers', answer: list({ id: 5, name: 'Greenfield', type_label: 'Business', phone: null, terms_label: 'Net 30', is_system: false, has_credit: true, available_credit: 10, status: 'good_standing', balance: 0 }), press: 'tbody tr', detail: '/customers/5', title: 'Greenfield' },
  { route: '/time-records', page: TimeRecordsPage, path: '/time-records', answer: list({ id: 6, work_date: '2026-12-21', type: 'work', type_label: 'Work', is_counted: true, started_at: at, ended_at: at, hours: 4, state: 'closed', updated_at: at, correction: null, employee: { id: 1, name: 'Rey Mendoza' } }), press: 'tbody tr', detail: '/time-records/6', title: 'Rey Mendoza' },
  { route: '/admin/users', page: AdminPage, path: '/users', answer: [{ id: 8, name: 'Liza Cruz', initials: 'LC', username: 'liza', email: null, mobile: null, role: 'clerk', role_label: 'Clerk', is_active: true, signs_in_with_pin: false, has_app_login: false, last_login_at: null, store_ids: [1] }], press: '[aria-label="Edit Liza Cruz"]', detail: '/users/8', title: 'Edit Liza Cruz' }
]

describe('a slide panel and its record', () => {
  let page: Awaited<ReturnType<typeof mountSuspended>> | undefined
  const dialog = () => document.querySelector('[role="dialog"]')

  beforeEach(() => {
    clearNuxtData()
    useAuthStore().setUser({ id: 1, name: 'Ana', permissions: ['view-reports', 'view-cost', 'view-all-sales', 'manage-products', 'manage-stock', 'manage-customers', 'manage-settings', 'manage-users', 'manage-time-records', 'transfer-stock'], stores: [] } as unknown as User)
    api.get.mockReset()
  })
  afterEach(() => page?.unmount())

  it.each(PAGES)('$route opens with the title and a skeleton, asks for the record, and closes when that fails', async ({ route, page: component, path, answer, press, detail, title }) => {
    let fail: (error: Error) => void = () => {}
    api.get.mockImplementation((asked: string) => asked === detail
      ? new Promise((_, reject) => { fail = reject })
      : Promise.resolve(asked === path ? answer : asked === '/time-records/today' ? { server_time: at, people: [] } : asked === '/lookups' ? null : []))
    page = await mountSuspended(component, { route, attachTo: document.body, global: { stubs: { AppPagePanel: { template: '<div><slot /></div>' } } } })
    await flushPromises()
    expect(api.get).not.toHaveBeenCalledWith(detail)

    await page.find(press).trigger('click')
    await flushPromises()

    expect(api.get.mock.calls.filter(([asked]) => asked === detail)).toHaveLength(1)
    expect(dialog()?.textContent).toContain(title)
    expect(dialog()?.textContent).toContain('Loading')
    expect(dialog()?.querySelector('input, table')).toBeNull()
    expect(dialog()?.textContent).not.toMatch(/₱0\.00/)

    fail(new Error('Offline'))
    await flushPromises()
    await vi.waitFor(() => expect(dialog()?.getAttribute('data-state') ?? 'closed').toBe('closed'))
  })

  it('/admin asks only for what the open section shows', async () => {
    api.get.mockImplementation(async (asked: string) => asked === '/lookups' ? null : [])
    page = await mountSuspended(AdminPage, { route: '/admin/backups', global: { stubs: { AppPagePanel: { template: '<div><slot /></div>' } } } })
    await flushPromises()

    expect(api.get.mock.calls.map(([asked]) => asked).filter(asked => asked !== '/lookups')).toEqual(['/exports'])
  })
})
