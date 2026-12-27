import type { ProductListMeta, Tone } from '~/types/api'

interface StockLevel { value: string, label: string, icon: string, tone: Tone, count?: number }

const LEVELS: Omit<StockLevel, 'count'>[] = [
  { value: 'all', label: 'All products', icon: 'i-lucide-package', tone: 'secondary' },
  { value: 'low', label: 'Low stock', icon: 'i-lucide-triangle-alert', tone: 'warning' },
  { value: 'out', label: 'Out of stock', icon: 'i-lucide-circle-x', tone: 'error' },
  { value: 'nocost', label: 'No cost yet', icon: 'i-lucide-circle-dollar-sign', tone: 'neutral' }
]

/**
 * Filters of a product list, kept in the URL (`?filter=&category=&brand=&supplier=`) so refresh, back and
 * bookmarks work. An unknown value means all. Call `useCatalog().load()` before fetching the list: ids are
 * checked against the catalog.
 */
export function useProductFilters() {
  const route = useRoute()
  const { path } = route
  const { categories, brands, suppliers } = useCatalog()

  const filter = computed(() => LEVELS.find(({ value }) => value === route.query.filter)?.value ?? 'all')
  const category = computed(() => categories.value.find(({ id }) => String(id) === route.query.category)?.id)
  const brand = computed(() => brands.value.find(({ id }) => String(id) === route.query.brand)?.id)
  const supplier = computed(() => suppliers.value.find(({ id }) => String(id) === route.query.supplier)?.id)

  /** Stock level choices with how many products each has. */
  function levels(counts?: ProductListMeta['counts']): StockLevel[] {
    return LEVELS.map(level => ({ ...level, count: counts?.[level.value as keyof typeof counts] }))
  }

  /** This page with some of its query changed and the rest kept; `all` or nothing drops one. */
  function link(change: Record<string, string | number | null | undefined>) {
    const changed = Object.fromEntries(Object.entries(change).map(([key, value]) => [key, value === 'all' ? undefined : value ?? undefined]))

    return { path, query: { ...route.query, ...changed } }
  }

  return { filter, category, brand, supplier, levels, link }
}
