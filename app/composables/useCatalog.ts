import type { Category, Supplier } from '~/types/api'

/** Categories and suppliers, fetched once per session. */
export function useCatalog() {
  const api = useApi()
  const categories = useState<Category[]>('catalog-categories', () => [])
  const suppliers = useState<Supplier[]>('catalog-suppliers', () => [])

  /** After a category was added, changed or deleted. */
  async function reloadCategories(): Promise<void> {
    categories.value = await api.get<Category[]>('/categories')
  }

  async function load(): Promise<void> {
    if (!categories.value.length) {
      await reloadCategories()
    }
    if (!suppliers.value.length && useAuthStore().can('manage-products')) {
      suppliers.value = await api.get<Supplier[]>('/suppliers')
    }
  }

  return { categories, suppliers, load, reloadCategories }
}
