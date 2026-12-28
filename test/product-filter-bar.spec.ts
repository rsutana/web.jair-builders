import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProductsFilterBar, ProductsSearchField, UiChipGroup, USelectMenu } from '#components'
import type { Brand, Category } from '~/types/api'

describe('ProductsFilterBar', () => {
  beforeEach(() => {
    const { categories, brands, suppliers } = useCatalog()
    categories.value = [{ id: 1, name: 'Tools' } as Category, { id: 2, name: 'Paint' } as Category]
    brands.value = [{ id: 5, name: 'Boysen', category_ids: [2] }, { id: 6, name: 'DEWALT', category_ids: [1] }] as Brand[]
    suppliers.value = []
  })

  async function pickers(by: ('category' | 'brand' | 'supplier')[], route = '/login') {
    const bar = await mountSuspended(ProductsFilterBar, { route, props: { by, placeholder: 'Search', search: '' } })

    return bar.findAllComponents(USelectMenu)
  }

  it('shows the asked pickers that have something to pick', async () => {
    expect((await pickers(['category', 'brand', 'supplier'])).map(picker => picker.props('placeholder'))).toEqual(['All categories', 'All brands'])
    expect((await pickers(['category'])).map(picker => picker.props('placeholder'))).toEqual(['All categories'])

    useCatalog().brands.value = []
    expect(await pickers(['brand'])).toHaveLength(0)
  })

  it('shows the stock level pills only when asked', async () => {
    const shown = async (by: ('level' | 'category')[]) => (await mountSuspended(ProductsFilterBar, { props: { by, placeholder: 'Search', search: '' } })).findComponent(UiChipGroup).exists()

    expect([await shown(['level', 'category']), await shown(['category'])]).toEqual([true, false])
  })

  it('lists the brands of the chosen category first', async () => {
    const [brand] = await pickers(['brand'], '/login?category=1')
    const groups = brand!.props('items') as { label: string }[][]

    expect(groups.map(group => group.map(({ label }) => label))).toEqual([['Tools', 'DEWALT'], ['Other brands', 'Boysen']])
  })

  it('counts search results within the filters of the list', async () => {
    const bar = await mountSuspended(ProductsFilterBar, { route: '/login?category=1&filter=low', props: { by: ['level', 'category'], placeholder: 'Search', search: '', within: { is_active: 1 } } })

    expect(bar.findComponent(ProductsSearchField).props('query')).toMatchObject({ category_id: 1, filter: 'low', is_active: 1 })
  })
})
