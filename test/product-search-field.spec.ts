import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductsSearchField } from '#components'
import type { ProductOption } from '~/types/api'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
mockNuxtImport('useApi', () => () => ({ get }))

const product = (id: number, sku: string, name: string, more: Partial<ProductOption> = {}) => ({
  id, sku, name, barcode: null, brand: null, unit: 'piece', is_active: true, qty_available: 5, stock_status: 'in_stock', selling: { price: 10 }, ...more
}) as ProductOption
const cement = product(1, 'CEM-001', 'Portland Cement')
const white = product(2, 'CEM-002', 'White Cement', { qty_available: 0 })

function answer(products: ProductOption[], isClose = false, total = products.length) {
  return { data: products, meta: { total, is_close_match: isClose } }
}

describe('ProductsSearchField', () => {
  let field: Awaited<ReturnType<typeof mount>>

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    get.mockReset()
  })
  afterEach(() => {
    field.unmount()
    vi.useRealTimers()
  })

  async function mount(props = {}) {
    field = await mountSuspended(ProductsSearchField, { props: { placeholder: 'Search', label: 'Search products', ...props }, attachTo: document.body })

    return field
  }

  async function type(text: string) {
    await field.find('input').setValue(text)
  }

  async function wait() {
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(50)
  }

  const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]
  const text = (element?: Element | null) => element?.textContent?.replace(/\s+/g, ' ').trim()

  it('previews what matches with the letters marked, and shows all of them in the list', async () => {
    get.mockResolvedValue(answer([cement, white], false, 7))
    await mount({ showAll: 'products', query: { category_id: 3 } })
    await type('cem')
    await wait()

    expect(get).toHaveBeenCalledExactlyOnceWith('/products', { category_id: 3, view: 'option', search: 'cem', sort: 'relevance', per_page: 8 })
    expect(options().map(text)[0]).toBe('All products matching “cem”7 products')
    expect(text(options()[1])).toContain('Portland Cement SKU CEM-001')
    expect([...options()[1]!.querySelectorAll('mark')].map(text)).toEqual(['Cem', 'CEM'])
    expect(document.body.textContent).toContain('2 of 7 shown')

    options()[0]!.click()
    await flushPromises()

    expect(field.emitted('update:modelValue')).toEqual([['cem']])
    expect(field.find('input').element.value).toBe('cem')
    expect(field.emitted('pick')).toBeUndefined()
  })

  it('updates the list while typing, once per pause', async () => {
    get.mockResolvedValue(answer([cement]))
    await mount({ showAll: 'products' })
    await type('ce')
    await type('cem')
    expect(field.emitted('update:modelValue')).toBeUndefined()
    await wait()

    expect(field.emitted('update:modelValue')).toEqual([['cem']])
    expect(options()).toHaveLength(2)
  })

  it('picks a tapped product', async () => {
    get.mockResolvedValue(answer([cement, white]))
    await mount()
    await type('cem')
    await wait()
    options()[1]!.click()
    await flushPromises()

    expect(field.emitted('pick')).toEqual([[white]])
    expect(field.find('input').element.value).toBe('')
  })

  it('marks again when the same product matches a longer term', async () => {
    get.mockResolvedValue(answer([cement]))
    await mount()
    await type('cem')
    await wait()
    await type('cement')
    await wait()

    expect(text(options()[0]!.querySelector('mark'))).toBe('Cement')
  })

  it('filters the list on Enter without waiting, and empties it with Clear', async () => {
    get.mockResolvedValue(answer([cement]))
    await mount({ showAll: 'products' })
    await type('cem')
    await field.find('input').trigger('keydown', { key: 'Enter' })

    expect(field.emitted('update:modelValue')).toEqual([['cem']])

    await field.find('button[aria-label="Clear the search"]').trigger('click')
    expect(field.emitted('update:modelValue')).toEqual([['cem'], ['']])
  })

  it('adds a scanned code once the answer is there', async () => {
    get.mockResolvedValue(answer([cement, white]))
    await mount()
    await type('cem-002')
    await field.find('input').trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(field.emitted('pick')).toEqual([[white]])
    expect(get).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['one of several', 'cement', answer([cement, white])],
    ['a close spelling', 'cemnt', answer([cement], true)],
    ['nothing', 'hammer', answer([])],
    ['a blocked product', 'cem-002', answer([white])]
  ])('never adds %s on Enter', async (_, term, found) => {
    get.mockResolvedValue(found)
    await mount({ isBlocked: ({ qty_available }: ProductOption) => qty_available <= 0 })
    await type(term)
    await field.find('input').trigger('keydown', { key: 'Enter' })
    await wait()

    expect(field.emitted('pick')).toBeUndefined()
    expect(field.find('input').element.value).toBe(term)
  })

  it('takes the product chosen with the arrows, starting at the first', async () => {
    get.mockResolvedValue(answer([cement, white]))
    await mount()
    await type('cement')
    await wait()
    await field.find('input').trigger('keydown', { key: 'ArrowDown' })
    await field.find('input').trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(field.emitted('pick')).toEqual([[cement]])
  })

  it('says when the results are only spelled like it', async () => {
    get.mockResolvedValue(answer([cement], true))
    await mount()
    await type('cemnt')
    await wait()

    expect(document.body.textContent).toContain('No exact match. Closest:')
    expect(text(options()[0]!.querySelector('mark'))).toBe('Cement')
  })
})
