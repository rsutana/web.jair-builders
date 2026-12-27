import type { Brand, Category, Supplier } from '~/types/api'

/** Categories, brands and suppliers, fetched once per session. */
export function useCatalog() {
  const api = useApi()
  const categories = useState<Category[]>('catalog-categories', () => [])
  const brands = useState<Brand[]>('catalog-brands', () => [])
  const suppliers = useState<Supplier[]>('catalog-suppliers', () => [])

  /** After a category was added, changed or deleted. */
  async function reloadCategories(): Promise<void> {
    categories.value = await api.get<Category[]>('/categories')
  }

  /** After a brand was added, renamed or deleted. */
  async function reloadBrands(): Promise<void> {
    brands.value = await api.get<Brand[]>('/brands')
  }

  async function load(): Promise<void> {
    if (!categories.value.length) {
      await reloadCategories()
    }
    if (!brands.value.length) {
      await reloadBrands()
    }
    if (!suppliers.value.length && useAuthStore().can('manage-products')) {
      suppliers.value = await api.get<Supplier[]>('/suppliers')
    }
  }

  return { categories, brands, suppliers, load, reloadCategories, reloadBrands }
}
