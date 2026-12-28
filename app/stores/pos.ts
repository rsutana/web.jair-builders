import { defineStore } from 'pinia'
import type { CartLineInput, CounterProduct, CustomerRow, OwnerAuthorization, RequiredAuthorization, SaleQuote } from '~/types/api'
import type { ApiError } from '~/utils/api-error'
import { uncovered } from '~/utils/authorizations'

export interface CartLine {
  product: CounterProduct
  qty: number
  discount_pct: number
}

interface PendingChange {
  previous: CartLine[]
  requirements: RequiredAuthorization[]
}

/**
 * The counter cart. Every change is re-quoted by the server; a change that needs the Owner PIN
 * stays pending until approved, and is rolled back if the PIN pad is cancelled.
 */
export const usePosStore = defineStore('pos', () => {
  const api = useApi()
  const { counter } = useCounterStore()
  const lines = ref<CartLine[]>([])
  const customer = ref<CustomerRow | null>(null)
  const walkIn = ref<CustomerRow | null>(null)
  const quote = ref<SaleQuote | null>(null)
  const quoting = ref(false)
  const authorizations = ref<OwnerAuthorization[]>([])
  const pending = ref<PendingChange | null>(null)
  const notice = ref<{ text: string, tone: 'error' | 'info' } | null>(null)
  let sequence = 0

  const isEmpty = computed(() => lines.value.length === 0)
  /** Sent with everything the counter does. */
  const inStore = computed<{ store_id?: number }>(() => counter.value ? { store_id: counter.value.id } : {})
  const payload = computed<CartLineInput[]>(() => lines.value.map(line => ({ product_id: line.product.id, qty: line.qty, discount_pct: line.discount_pct })))
  const quoteLine = (productId: number) => quote.value?.lines.find(line => line.product_id === productId)

  function snapshot(): CartLine[] {
    return lines.value.map(line => ({ ...line }))
  }

  async function requote(previous: CartLine[]): Promise<void> {
    if (!customer.value) {
      return
    }
    if (isEmpty.value) {
      quote.value = null

      return
    }
    const current = ++sequence
    quoting.value = true
    try {
      const result = await api.post<SaleQuote>('/pos/quote', { ...inStore.value, customer_id: customer.value.id, lines: payload.value })

      if (current !== sequence) {
        return
      }
      if (result.blocked.length) {
        lines.value = previous
        notice.value = { text: result.blocked.join(' '), tone: 'error' }
        await requote(previous)

        return
      }
      quote.value = result
      const missing = result.needs_pin ? uncovered(result.required_authorizations, authorizations.value) : []

      if (missing.length) {
        pending.value = { previous, requirements: missing }
      } else if (!result.needs_pin && result.required_authorizations.length && useAuthStore().canApprove) {
        notice.value = { text: 'Owner override applied. It will be logged with the sale.', tone: 'info' }
      }
    } catch (caught) {
      if (current === sequence) {
        lines.value = previous
        notice.value = { text: (caught as ApiError).message, tone: 'error' }
      }
    } finally {
      if (current === sequence) {
        quoting.value = false
      }
    }
  }

  async function setLine(product: CounterProduct, qty: number, discountPct = 0): Promise<void> {
    const previous = snapshot()
    const index = lines.value.findIndex(line => line.product.id === product.id)

    if (qty <= 0) {
      if (index >= 0) {
        lines.value.splice(index, 1)
      }
    } else if (index >= 0) {
      lines.value[index] = { product, qty, discount_pct: discountPct }
    } else {
      lines.value.push({ product, qty, discount_pct: discountPct })
    }
    await requote(previous)
  }

  async function addOne(product: CounterProduct): Promise<void> {
    const line = lines.value.find(l => l.product.id === product.id)
    await setLine(product, (line?.qty ?? 0) + 1, line?.discount_pct ?? 0)
  }

  function approvePending(granted: OwnerAuthorization[]): void {
    authorizations.value.push(...granted)
    pending.value = null
  }

  async function cancelPending(): Promise<void> {
    if (!pending.value) {
      return
    }
    lines.value = pending.value.previous
    pending.value = null
    await requote(snapshot())
  }

  async function setCustomer(next: CustomerRow): Promise<void> {
    customer.value = next
    await requote(snapshot())
  }

  async function restore(next: CustomerRow, restored: CartLine[]): Promise<void> {
    customer.value = next
    lines.value = restored
    authorizations.value = []
    await requote([])
  }

  function clear(): void {
    lines.value = []
    quote.value = null
    authorizations.value = []
    pending.value = null
    customer.value = walkIn.value
  }

  return {
    lines, customer, walkIn, quote, quoting, authorizations, pending, notice,
    isEmpty, payload, inStore, quoteLine, setLine, addOne, approvePending, cancelPending, setCustomer, restore, clear
  }
})
