import type { Brand, Category, Supplier } from '~/types/api'

/** The request under way: the pages, panels and forms on screen ask at the same time. */
let loading: Promise<void> | null = null

/** Categories, brands and suppliers, fetched once per session. */
export function useCatalog() {
  const api = useApi()
  const categories = useState<Category[]>('catalog-categories', () => [])
  const brands = useState<Brand[]>('catalog-brands', () => [])
  const suppliers = useState<Supplier[]>('catalog-suppliers', () => [])

  /** Categories with their icon, for pickers. */
  const categoryItems = computed(() => categories.value.map(({ id, name, icon }) => ({ value: id, label: name, icon: icon ?? DEFAULT_CATEGORY_ICON })))

  /** After a category was added, changed or deleted. */
  async function reloadCategories(): Promise<void> {
    categories.value = await api.get<Category[]>('/categories')
  }

  /** After a brand was added, renamed or deleted. */
  async function reloadBrands(): Promise<void> {
    brands.value = await api.get<Brand[]>('/brands')
  }

  async function fetchMissing(): Promise<void> {
    await Promise.all([
      categories.value.length ? undefined : reloadCategories(),
      brands.value.length ? undefined : reloadBrands(),
      suppliers.value.length || !useAuthStore().can('manage-products')
        ? undefined
        : api.get<Supplier[]>('/suppliers').then((list) => {
            suppliers.value = list
          })
    ])
  }

  function load(): Promise<void> {
    loading ??= fetchMissing().finally(() => {
      loading = null
    })

    return loading
  }

  return { categories, categoryItems, brands, suppliers, load, reloadCategories, reloadBrands }
}
