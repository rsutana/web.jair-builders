import { describe, expect, it } from 'vitest'
import type { Brand, Category } from '~/types/api'

const category = (id: number, name: string): Category => ({ id, name, slug: name.toLowerCase(), icon: null, sort_order: id })
const brand = (id: number, name: string, category_ids: number[] = []): Brand => ({ id, name, category_ids })

const tools = category(1, 'Tools')
const electrical = category(2, 'Electrical')
const paint = category(3, 'Paint')
const categories = [tools, electrical, paint]
const brands = [brand(1, 'Omni', [2, 1]), brand(2, 'DEWALT', [1]), brand(3, 'Holcim'), brand(4, 'apo', [99])]

function shape(groups: ReturnType<typeof groupBrands>) {
  return groups.map(group => [group.category?.name ?? null, group.brands.map(({ name }) => name)])
}

describe('groupBrands', () => {
  it('follows the category order, repeats shared brands and puts brands without a known category last', () => {
    expect(shape(groupBrands(brands, categories))).toEqual([
      ['Tools', ['DEWALT', 'Omni']],
      ['Electrical', ['Omni']],
      [null, ['apo', 'Holcim']]
    ])
  })

  it('sorts names Z to A inside each group', () => {
    expect(shape(groupBrands(brands, categories, { descending: true }))).toEqual([
      ['Tools', ['Omni', 'DEWALT']],
      ['Electrical', ['Omni']],
      [null, ['Holcim', 'apo']]
    ])
  })

  it('combines search with the category filter', () => {
    expect(shape(groupBrands(brands, categories, { search: ' OM ', filter: 1 }))).toEqual([['Tools', ['Omni']]])
    expect(shape(groupBrands(brands, categories, { filter: 'none' }))).toEqual([[null, ['apo', 'Holcim']]])
    expect(groupBrands(brands, categories, { filter: 3 })).toEqual([])
  })

  it('finds a misspelled brand', () => {
    expect(shape(groupBrands(brands, categories, { search: 'dewlat' }))).toEqual([['Tools', ['DEWALT']]])
  })
})

describe('brandPickerItems', () => {
  const labels = (chosen?: Category) => brandPickerItems(brands, chosen).map(group => group.map(({ label }) => label))

  it('lists the chosen category first and keeps the others', () => {
    expect(labels(electrical)).toEqual([['Electrical', 'Omni'], ['Other brands', 'DEWALT', 'Holcim', 'apo']])
  })

  it('has no headings without a category or a matching brand', () => {
    const all = [['Omni', 'DEWALT', 'Holcim', 'apo']]

    expect(labels()).toEqual(all)
    expect(labels(paint)).toEqual(all)
  })
})
