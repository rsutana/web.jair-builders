import type { Category, Supplier, Unit } from '~/types/api'

export const UNITS: Unit[] = ['piece', 'bag', 'box', 'can', 'kilo', 'length', 'meter', 'roll', 'sheet']

/** Categories and suppliers, fetched once per session. */
export function useCatalog() {
  const api = useApi()
  const categories = useState<Category[]>('catalog-categories', () => [])
  const suppliers = useState<Supplier[]>('catalog-suppliers', () => [])

  async function load(): Promise<void> {
    if (!categories.value.length) {
      categories.value = await api.get<Category[]>('/categories')
    }
    if (!suppliers.value.length && useAuthStore().can('manage-products')) {
      suppliers.value = await api.get<Supplier[]>('/suppliers')
    }
  }

  return { categories, suppliers, load }
}
