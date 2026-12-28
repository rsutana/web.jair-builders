import type { Paginated, Product } from '~/types/api'

/** Type-ahead product picker: debounced `GET /products?search=` as the term changes. `storeId`: quantities and prices of that store. */
export function useProductSearch(perPage = 8, storeId?: MaybeRefOrGetter<number | undefined>) {
  const api = useApi()
  const term = ref('')
  const results = ref<Product[]>([])

  watchDebounced(term, async (value) => {
    results.value = value.trim() ? (await api.get<Paginated<Product>>('/products', { search: value, per_page: perPage, ...(toValue(storeId) ? { store_id: toValue(storeId) } : {}) })).data : []
  }, { debounce: 250 })

  function clear() {
    term.value = ''
    results.value = []
  }

  return { term, results, clear }
}
