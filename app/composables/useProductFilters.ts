import type { ProductListMeta, Tone } from '~/types/api'

interface StockLevel { value: string, label: string, sub: string, icon: string, tone: Tone, count?: number }

const LEVELS: Omit<StockLevel, 'count'>[] = [
  { value: 'all', label: 'All products', sub: 'At any stock level', icon: 'i-lucide-package', tone: 'secondary' },
  { value: 'low', label: 'Low stock', sub: 'Below the reorder level', icon: 'i-lucide-triangle-alert', tone: 'warning' },
  { value: 'out', label: 'Out of stock', sub: 'None left to sell', icon: 'i-lucide-circle-x', tone: 'error' },
  { value: 'nocost', label: 'No cost yet', sub: 'Nothing received so far', icon: 'i-lucide-circle-dollar-sign', tone: 'neutral' }
]

/**
 * Filters of a product list, kept in the URL (`?filter=&category=&brand=&supplier=`) so refresh, back and
 * bookmarks work. An unknown value means all. Ids are checked against the catalog, so the function that fetches
 * the list first awaits `useCatalog().load()`. Watch `urlKey` for asking the list again, not the filters: they
 * also change when the catalog arrives.
 */
export function useProductFilters() {
  const route = useRoute()
  const { categories, brands, suppliers } = useCatalog()

  const filter = computed(() => LEVELS.find(({ value }) => value === route.query.filter)?.value ?? 'all')
  const category = computed(() => categories.value.find(({ id }) => String(id) === route.query.category)?.id)
  const brand = computed(() => brands.value.find(({ id }) => String(id) === route.query.brand)?.id)
  const supplier = computed(() => suppliers.value.find(({ id }) => String(id) === route.query.supplier)?.id)

  const urlKey = computed(() => JSON.stringify(['filter', 'category', 'brand', 'supplier'].map(key => route.query[key])))

  /** Stock level choices with how many products each has. */
  function levels(counts?: ProductListMeta['counts']): StockLevel[] {
    return LEVELS.map(level => ({ ...level, count: counts?.[level.value as keyof typeof counts] }))
  }

  /** This page with some of its query changed and the rest kept; `all` or nothing drops one. */
  function link(change: Record<string, string | number | null | undefined>) {
    const changed = Object.fromEntries(Object.entries(change).map(([key, value]) => [key, value === 'all' ? undefined : value ?? undefined]))

    return { path: route.path, query: { ...route.query, ...changed } }
  }

  return { filter, category, brand, supplier, urlKey, levels, link }
}
