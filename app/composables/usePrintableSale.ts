import type { Sale, StoreSettings } from '~/types/api'

/** Loads a sale plus the business details, then opens the print dialog once rendered. */
export function usePrintableSale() {
  const route = useRoute()
  const api = useApi()
  const sale = ref<Sale | null>(null)
  const store = ref<StoreSettings | null>(null)
  const error = ref<string | null>(null)

  onMounted(async () => {
    try {
      const [loaded, settings] = await Promise.all([
        api.get<Sale>(`/sales/${route.params.id}`),
        useStoreSettings().load()
      ])
      sale.value = loaded
      store.value = settings
      await nextTick()
      setTimeout(() => window.print(), 300)
    } catch (caught) {
      error.value = (caught as Error).message
    }
  })

  return { sale, store, error, isReprint: computed(() => route.query.reprint === '1') }
}
