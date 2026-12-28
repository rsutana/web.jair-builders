import type { Paginated, ProductOption, ProductSearchMeta } from '~/types/api'

export interface FoundProducts {
  /** What was searched, to mark it in the results. */
  term: string
  products: ProductOption[]
  total: number
  isClose: boolean
}

/**
 * Products matching `term` while it is typed, best first (`GET /products?view=option&sort=relevance`). `storeId`: quantities
 * and prices of that store; `query`: filters to stay within. The last results stay until the next ones arrive.
 * `settle()` answers for what is typed right now, for Enter and scanners that don't wait.
 */
export function useProductSearch(options: {
  perPage?: number
  storeId?: MaybeRefOrGetter<number | undefined>
  query?: MaybeRefOrGetter<Record<string, unknown> | undefined>
} = {}) {
  const api = useApi()
  const { storeId: pickedStoreId } = useStores()
  const { run } = useAction()
  const term = ref('')
  const found = shallowRef<FoundProducts | null>(null)
  const isLoading = ref(false)
  let asked: { key: string, answer: Promise<FoundProducts | null> } | null = null

  const query = computed(() => ({
    ...toValue(options.query),
    ...(toValue(options.storeId) ? { store_id: toValue(options.storeId) } : {}),
    view: 'option',
    search: term.value.trim(),
    sort: 'relevance',
    per_page: options.perPage ?? 8
  }))
  // `useApi()` adds the picked store by itself, so it belongs to the question too.
  const key = computed(() => JSON.stringify([query.value, pickedStoreId.value]))

  function forget() {
    asked = null
    found.value = null
    isLoading.value = false
  }

  function settle(): Promise<FoundProducts | null> {
    if (!query.value.search) {
      forget()

      return Promise.resolve(null)
    }
    if (asked?.key !== key.value) {
      asked = { key: key.value, answer: ask(key.value) }
    }

    return asked.answer
  }

  async function ask(question: string): Promise<FoundProducts | null> {
    const { search } = query.value
    isLoading.value = true
    const page = await run(() => api.get<Paginated<ProductOption> & { meta: ProductSearchMeta }>('/products', query.value))

    // Something else was typed meanwhile: that answer counts.
    if (asked?.key !== question) return null
    if (!page) {
      forget()

      return null
    }
    isLoading.value = false
    found.value = { term: search, products: page.data, total: page.meta.total, isClose: page.meta.is_close_match }

    return found.value
  }

  watch(term, (value) => {
    if (!value.trim()) forget()
  })
  watchDebounced(key, settle, { debounce: 200 })

  function clear() {
    term.value = ''
    forget()
  }

  return { term, found, isLoading, settle, clear }
}
