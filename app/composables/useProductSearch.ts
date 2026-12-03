import type { Paginated, Product } from '~/types/api'

/** Type-ahead product picker: debounced `GET /products?search=` as the term changes. */
export function useProductSearch(perPage = 8) {
  const api = useApi()
  const term = ref('')
  const results = ref<Product[]>([])

  watchDebounced(term, async (value) => {
    results.value = value.trim() ? (await api.get<Paginated<Product>>('/products', { search: value, per_page: perPage })).data : []
  }, { debounce: 250 })

  function clear() {
    term.value = ''
    results.value = []
  }

  return { term, results, clear }
}
