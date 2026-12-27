import { beforeEach, describe, expect, it } from 'vitest'
import type { Category, Supplier } from '~/types/api'

describe('useProductFilters', () => {
  beforeEach(() => {
    const { categories, suppliers } = useCatalog()
    categories.value = [{ id: 3, name: 'Tools' } as Category]
    suppliers.value = [{ id: 5, name: 'Tibay Trading' } as Supplier]
  })

  it('reads the filters from the URL', async () => {
    await navigateTo('/login?filter=low&category=3&supplier=5')
    const { filter, category, brand, supplier } = useProductFilters()

    expect([filter.value, category.value, brand.value, supplier.value]).toEqual(['low', 3, undefined, 5])
  })

  it('takes an unknown value as all', async () => {
    await navigateTo('/login?filter=nope&category=99')
    const { filter, category } = useProductFilters()

    expect([filter.value, category.value]).toEqual(['all', undefined])
  })

  it('links to one changed filter and keeps the rest of the URL', async () => {
    await navigateTo('/login?category=3&sort=price')
    const { link } = useProductFilters()

    expect(link({ filter: 'out' })).toEqual({ path: '/login', query: { category: '3', sort: 'price', filter: 'out' } })
  })

  it('links to the section open now, not the one the page started on', async () => {
    await navigateTo('/login')
    const { link } = useProductFilters()

    await navigateTo('/forgot-password')
    expect(link({ filter: 'low' }).path).toBe('/forgot-password')
  })

  it.each(['all', null, undefined])('drops a filter set to %s', async (value) => {
    await navigateTo('/login?filter=low&category=3')
    const { link } = useProductFilters()

    expect(link({ filter: value }).query).toEqual({ filter: undefined, category: '3' })
  })

  it('counts products per stock level', () => {
    const { levels } = useProductFilters()

    expect(levels({ all: 9, low: 2, out: 1, nocost: 0, damaged: 4 }).map(({ value, count }) => [value, count])).toEqual([['all', 9], ['low', 2], ['out', 1], ['nocost', 0]])
  })
})
