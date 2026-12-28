import type { UserStore } from '~/types/api'

const PICKED_KEY = 'store-picked'
const COUNTER_KEY = 'store-counter'

/** Shared by every caller at once, and remembered on this device. */
function useDeviceStoreId(key: string) {
  const id = useState<number | null>(key, () => Number(localStorage.getItem(key)) || null)

  function set(next: number | null) {
    id.value = next
    if (next === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, String(next))
    }
  }

  return { id, set }
}

/**
 * The stores the signed-in user may open and the one picked in the sidebar, which `useApi()` sends with
 * every request. With one store there is nothing to pick and nothing about stores is shown.
 */
export function useStores() {
  const auth = useAuthStore()
  const picked = useDeviceStoreId(PICKED_KEY)

  const stores = computed<UserStore[]>(() => auth.user?.stores ?? [])
  const openStores = computed(() => stores.value.filter(store => store.is_active))
  /** Only the back office has the picker: elsewhere one left by someone else on this device must not count. */
  const canPick = computed(() => stores.value.length > 1 && useHasBackOffice())
  /** `null`: every store the user may open. */
  const store = computed(() => (canPick.value && stores.value.find(({ id }) => id === picked.id.value)) || null)
  const storeId = computed(() => store.value?.id ?? null)
  /** Lists hold records of more than one store, so they say which. */
  const showsSeveral = computed(() => stores.value.length > 1 && storeId.value === null)
  /** The company has branches, although this user may work in one only. */
  const hasBranches = computed(() => auth.user?.has_several_stores ?? false)

  function nameOf(id: number | null | undefined): string {
    return stores.value.find(store => store.id === id)?.name ?? ''
  }

  /** Every list and figure on screen is asked again. */
  async function pick(id: number | null): Promise<void> {
    picked.set(id)
    await refreshNuxtData()
  }

  return { stores, openStores, canPick, store, storeId, showsSeveral, hasBranches, nameOf, pick }
}

/** The store this counter sells for: kept on the device, apart from what the back office looks at. */
export function useCounterStore() {
  const { openStores } = useStores()
  const saved = useDeviceStoreId(COUNTER_KEY)

  /** `null`: several to choose from and none chosen on this device yet. */
  const counter = computed(() => (openStores.value.length === 1 ? openStores.value[0] : openStores.value.find(({ id }) => id === saved.id.value)) ?? null)
  const mustChoose = computed(() => openStores.value.length > 1 && counter.value === null)

  return { counter, mustChoose, openStores, choose: (id: number) => saved.set(id) }
}

/**
 * Which store a form writes to: the picked one, or asked with `UiStoreField` while the sidebar says All
 * stores. Put `payload` in the body and keep the form's button off while `isMissing`.
 */
export function useStoreChoice() {
  const { storeId, openStores } = useStores()
  const chosen = ref<number>()

  const mustChoose = computed(() => storeId.value === null && openStores.value.length > 1)
  const target = computed(() => mustChoose.value ? chosen.value : storeId.value ?? openStores.value[0]?.id)
  const isMissing = computed(() => mustChoose.value && !chosen.value)
  const payload = computed<{ store_id?: number }>(() => target.value ? { store_id: target.value } : {})

  return { chosen, mustChoose, target, isMissing, payload }
}
