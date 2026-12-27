import type { Brand, Category } from '~/types/api'

export interface BrandGroup {
  /** `null` holds the brands without a category. */
  category: Category | null
  brands: Brand[]
}

/** Category filter: everything, brands without a category, or one category id. */
export type BrandCategoryFilter = 'all' | 'none' | number

/**
 * Brands by category, in the categories' own order, those without one last. A brand sold in several
 * categories is in each of them. Groups without a match are left out.
 */
export function groupBrands(brands: Brand[], categories: Category[], options: { search?: string, filter?: BrandCategoryFilter, descending?: boolean } = {}): BrandGroup[] {
  const { search = '', filter = 'all', descending = false } = options
  const term = search.trim().toLowerCase()
  const known = new Set(categories.map(category => category.id))
  const matches = brands
    .filter(brand => brand.name.toLowerCase().includes(term))
    .sort((a, b) => a.name.localeCompare(b.name) * (descending ? -1 : 1))

  return [
    ...categories
      .filter(category => filter === 'all' || filter === category.id)
      .map(category => ({ category, brands: matches.filter(brand => brand.category_ids.includes(category.id)) })),
    {
      category: null,
      brands: filter === 'all' || filter === 'none' ? matches.filter(brand => !brand.category_ids.some(id => known.has(id))) : []
    }
  ].filter(group => group.brands.length)
}

/** Items for a brand picker: the chosen category's brands first, then the others. */
export function brandPickerItems(brands: Brand[], category?: Category) {
  const toItem = (brand: Brand) => ({ label: brand.name, value: brand.id })
  const matching = category ? brands.filter(brand => brand.category_ids.includes(category.id)) : []
  const others = brands.filter(brand => !matching.includes(brand))

  if (!category || !matching.length || !others.length) {
    return [brands.map(toItem)]
  }

  // Headings need a value of their own: without one the picker takes them for the empty choice.
  return [
    [{ type: 'label' as const, label: category.name, value: -1 }, ...matching.map(toItem)],
    [{ type: 'label' as const, label: 'Other brands', value: -2 }, ...others.map(toItem)]
  ]
}
