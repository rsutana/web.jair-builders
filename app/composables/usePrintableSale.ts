import type { Sale, StoreSettings } from '~/types/api'

/** Loads a sale plus the business details, with those of its store where it has its own, then opens the print dialog once rendered. */
export function usePrintableSale() {
  const route = useRoute()
  const api = useApi()
  const sale = ref<Sale | null>(null)
  const { hasBranches } = useStores()
  const store = ref<StoreSettings & { branch?: string, phone?: string | null } | null>(null)
  const error = ref<string | null>(null)

  onMounted(async () => {
    try {
      const [loaded, settings] = await Promise.all([
        api.get<Sale>(`/sales/${route.params.id}`),
        useStoreSettings().load()
      ])
      sale.value = loaded
      store.value = {
        ...settings,
        branch: hasBranches.value ? loaded.store?.name : undefined,
        address: loaded.store?.address || settings.address,
        phone: loaded.store?.phone,
        tin: loaded.store?.tin || settings.tin,
        receipt_footer: loaded.store?.receipt_footer || settings.receipt_footer
      }
      await nextTick()
      setTimeout(() => window.print(), 300)
    } catch (caught) {
      error.value = (caught as Error).message
    }
  })

  return { sale, store, error, isReprint: computed(() => route.query.reprint === '1') }
}
