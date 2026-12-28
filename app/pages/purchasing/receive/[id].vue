<script setup lang="ts">
import type { ActionResult, GoodsReceipt, Product, PurchaseOrder, ReceiptPreview } from '~/types/api'

definePageMeta({ permission: 'manage-purchasing' })

interface CountLine {
  key: string
  purchase_order_line_id: number | null
  product_id: number
  name: string
  unit: string
  is_decimal_qty: boolean
  ordered: number | null
  outstanding: number | null
  unit_cost: number
  good: number
  damaged: number
}

const route = useRoute()
const api = useApi()
const toast = useToast()
const { suppliers, load: loadCatalog } = useCatalog()
const isDirect = route.params.id === 'direct'
const step = ref<'count' | 'review' | 'done'>('count')
const order = ref<PurchaseOrder | null>(null)
const supplierId = ref<number | undefined>()
const dr = ref('')
const invoice = ref('')
const freight = ref('0')
const lines = ref<CountLine[]>([])
const preview = ref<ReceiptPreview | null>(null)
const receipt = ref<GoodsReceipt | null>(null)
const { busy, run } = useAction()
const { chosen: storeChosen, mustChoose, isMissing: isStoreMissing, payload: inStore } = useStoreChoice()
const { hasBranches } = useStores()
const { term: productSearch, results: productResults, clear: clearSearch } = useProductSearch()

onMounted(async () => {
  if (isDirect) {
    await loadCatalog()

    return
  }
  order.value = await api.get<PurchaseOrder>(`/purchase-orders/${route.params.id}`)
  lines.value = (order.value.lines ?? []).filter(line => line.qty_outstanding > 0).map(line => ({
    key: `po-${line.id}`,
    purchase_order_line_id: line.id,
    product_id: line.product_id,
    name: line.name,
    unit: line.unit,
    is_decimal_qty: line.is_decimal_qty,
    ordered: line.qty_ordered,
    outstanding: line.qty_outstanding,
    unit_cost: line.unit_cost,
    good: 0,
    damaged: 0
  }))
})

function addProduct(product: Product) {
  if (!lines.value.some(line => line.product_id === product.id)) {
    lines.value.push({ key: `p-${product.id}`, purchase_order_line_id: null, product_id: product.id, name: product.name, unit: product.unit, is_decimal_qty: product.is_decimal_qty, ordered: null, outstanding: null, unit_cost: product.average_cost ?? 0, good: 0, damaged: 0 })
  }
  clearSearch()
}

function flag(line: CountLine): { label: string, color: 'neutral' | 'warning' | 'error' | 'success' } {
  if (!line.good && !line.damaged) return { label: 'Not counted', color: 'neutral' }
  const left = line.outstanding === null ? 0 : line.outstanding - line.good - line.damaged
  if (left > 0) return { label: `${qtyNumber(left)} short`, color: 'warning' }
  if (line.damaged) return { label: 'Has damage', color: 'error' }

  return { label: 'Matches', color: 'success' }
}

const steps = computed(() => [
  { title: 'Count what arrived', value: 'count' },
  { title: 'Review differences', value: 'review' },
  { title: 'Posted', value: 'done' }
])

function payload(isPreview: boolean) {
  return {
    preview: isPreview,
    // An order knows its store.
    ...(isDirect ? inStore.value : {}),
    supplier_id: isDirect ? supplierId.value : undefined,
    delivery_receipt_no: dr.value.trim() || null,
    supplier_invoice_no: invoice.value.trim() || null,
    freight: Number.parseFloat(freight.value) || 0,
    lines: lines.value.filter(l => l.good || l.damaged).map(l => isDirect
      ? { product_id: l.product_id, unit_cost: l.unit_cost, qty_good: l.good, qty_damaged: l.damaged }
      : { purchase_order_line_id: l.purchase_order_line_id, qty_good: l.good, qty_damaged: l.damaged })
  }
}

const endpoint = computed(() => isDirect ? '/goods-receipts' : `/purchase-orders/${route.params.id}/receipts`)

async function toReview() {
  if (!dr.value.trim()) {
    toast.add({ title: 'Enter the delivery receipt number first.', color: 'warning' })

    return
  }
  const checked = await run(() => api.post<ReceiptPreview>(endpoint.value, payload(true)))
  if (checked) {
    preview.value = checked
    step.value = 'review'
  }
}

async function post() {
  const result = await run(() => api.post<ActionResult<GoodsReceipt>>(endpoint.value, payload(false)))
  if (result) {
    receipt.value = result.data
    step.value = 'done'
    toast.add({ title: `${result.number} posted`, description: 'Stock and average costs are updated.', color: 'success', icon: 'i-lucide-check' })
  }
}

const poAfter = computed(() => {
  if (isDirect || !preview.value) return null

  return lines.value.some(l => (l.outstanding ?? 0) - l.good - l.damaged > 0) ? 'Partially received' : 'Received'
})
const supplierItems = computed(() => suppliers.value.map(s => ({ label: s.name, value: s.id })))
</script>

<template>
  <AppPagePanel
    :title="isDirect ? 'Direct receipt' : `Receive ${order?.number ?? ''}`"
    :description="isDirect ? 'Goods that arrived without a purchase order.' : [order?.supplier?.name, hasBranches && order?.store && `receiving into ${order.store.name}`].filter(Boolean).join(' · ')"
  >
    <template #actions>
      <UButton
        to="/purchasing"
        label="Purchase orders"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
      />
    </template>

    <UStepper
      :model-value="step"
      :items="steps"
      disabled
      color="secondary"
      class="max-w-2xl"
      :ui="{ title: 'max-sm:px-2 max-sm:text-xs max-sm:text-balance' }"
    />

    <template v-if="step === 'count'">
      <div class="grid items-end gap-3 rounded-2xl bg-default p-4 ring ring-line sm:grid-cols-2 lg:grid-cols-4">
        <UiStoreField
          v-if="isDirect && mustChoose"
          v-model="storeChosen"
          label="Received in"
        />
        <UFormField
          v-if="isDirect"
          label="Supplier"
          required
        >
          <USelect
            v-model="supplierId"
            :items="supplierItems"
            placeholder="Pick a supplier"
            class="w-full"
          />
        </UFormField>
        <UiField
          label="Delivery receipt no."
          required
          info="Printed on the supplier’s paper."
        >
          <UInput
            v-model="dr"
            class="w-full"
          />
        </UiField>
        <UFormField
          label="Supplier invoice no."
          hint="optional"
        >
          <UInput
            v-model="invoice"
            class="w-full"
          />
        </UFormField>
        <UiField
          label="Freight"
          info="Spread over accepted goods by value."
        >
          <UInput
            v-model="freight"
            inputmode="decimal"
            class="w-full"
          />
        </UiField>
      </div>

      <div
        v-if="isDirect"
        class="relative max-w-xl"
      >
        <UInput
          v-model="productSearch"
          icon="i-lucide-search"
          placeholder="Add a product by name or SKU"
          class="w-full"
          aria-label="Add product"
        />
        <ul
          v-if="productResults.length"
          class="absolute inset-x-0 z-10 mt-1 max-h-64 overflow-y-auto rounded-xl bg-default shadow-lg ring ring-line"
        >
          <li
            v-for="product in productResults"
            :key="product.id"
          >
            <button
              type="button"
              class="flex min-h-12 w-full items-center px-3 text-left hover:bg-sand"
              @click="addProduct(product)"
            >
              {{ product.name }} <span class="ms-2 text-sm text-muted">{{ product.sku }}</span>
            </button>
          </li>
        </ul>
      </div>

      <div class="flex flex-col gap-2">
        <div
          v-for="line in lines"
          :key="line.key"
          class="flex flex-wrap items-center gap-4 rounded-2xl bg-default p-4 ring ring-line"
        >
          <div class="flex min-w-48 flex-1 flex-col max-sm:basis-full">
            <span class="font-semibold">{{ line.name }}</span>
            <span
              v-if="line.ordered !== null"
              class="text-sm text-muted"
            >Ordered {{ qty(line.ordered, line.unit) }} · still due {{ qty(line.outstanding, line.unit) }} · {{ peso(line.unit_cost) }} each</span>
            <UFormField
              v-else
              label="Unit cost"
              class="mt-1 max-w-40"
            >
              <UInputNumber
                v-model="line.unit_cost"
                :min="0"
                :step="0.01"
                :format-options="{ minimumFractionDigits: 2 }"
              />
            </UFormField>
          </div>
          <UFormField
            label="Good"
            class="max-sm:flex-1"
          >
            <UInputNumber
              v-model="line.good"
              :min="0"
              :max="line.outstanding === null ? undefined : line.outstanding - line.damaged"
              :step="line.is_decimal_qty ? 0.5 : 1"
              size="xl"
              class="w-full sm:w-40"
            />
          </UFormField>
          <UFormField
            label="Damaged"
            class="max-sm:flex-1"
          >
            <UInputNumber
              v-model="line.damaged"
              :min="0"
              :max="line.outstanding === null ? undefined : line.outstanding - line.good"
              :step="line.is_decimal_qty ? 0.5 : 1"
              size="xl"
              color="error"
              class="w-full sm:w-40"
            />
          </UFormField>
          <UButton
            v-if="line.outstanding !== null"
            label="All arrived"
            color="neutral"
            variant="outline"
            @click="line.good = (line.outstanding ?? 0) - line.damaged"
          />
          <UBadge
            :label="flag(line).label"
            :color="flag(line).color"
            variant="soft"
            size="lg"
          />
        </div>
      </div>

      <div class="flex justify-end gap-2">
        <UButton
          to="/purchasing"
          label="Cancel"
          color="neutral"
          variant="outline"
        />
        <UButton
          label="Review differences"
          color="primary"
          :loading="busy"
          :disabled="!lines.some(l => l.good || l.damaged) || (isDirect && (!supplierId || isStoreMissing))"
          @click="toReview"
        />
      </div>
    </template>

    <template v-else-if="step === 'review' && preview">
      <div class="shrink-0 overflow-x-auto rounded-2xl bg-default ring ring-line">
        <table class="w-full text-[15px] md:min-w-[700px]">
          <thead>
            <tr class="border-b border-line text-left text-sm text-muted">
              <th class="w-full p-3 md:w-auto font-semibold">
                Product
              </th>
              <th class="p-3 text-right font-semibold">
                Accepted
              </th>
              <th class="p-3 text-right font-semibold">
                Damaged
              </th>
              <th
                v-if="!isDirect"
                class="p-3 text-right max-md:hidden font-semibold"
              >
                Still on order
              </th>
              <th class="p-3 text-right max-md:hidden font-semibold">
                Stock
              </th>
              <th class="p-3 text-right max-md:hidden font-semibold">
                Average cost
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="line in preview.lines"
              :key="line.product_id"
              class="border-b border-muted"
            >
              <td class="p-3 font-semibold">
                {{ line.name }}
                <span class="block text-sm font-normal text-muted md:hidden">Stock {{ qty(line.qty_on_hand_before, line.unit) }} → {{ qty(line.qty_on_hand_after, line.unit) }}</span>
                <span class="block text-sm font-normal text-muted md:hidden">Cost {{ line.avg_cost_before === null ? 'New' : peso(line.avg_cost_before) }} → {{ peso(line.avg_cost_after) }}</span>
                <span
                  v-if="(line.outstanding_after ?? 0) > 0"
                  class="block text-sm font-normal text-warning md:hidden"
                >{{ qty(line.outstanding_after, line.unit) }} still on order</span>
              </td>
              <td class="p-3 text-right text-success">
                +{{ qty(line.qty_good, line.unit) }}
              </td>
              <td class="p-3 text-right">
                {{ line.qty_damaged ? qty(line.qty_damaged, line.unit) : '—' }}
              </td>
              <td
                v-if="!isDirect"
                class="p-3 text-right max-md:hidden"
                :class="(line.outstanding_after ?? 0) > 0 ? 'text-warning' : 'text-success'"
              >
                {{ (line.outstanding_after ?? 0) > 0 ? qty(line.outstanding_after, line.unit) : 'None' }}
              </td>
              <td class="p-3 text-right max-md:hidden">
                {{ qty(line.qty_on_hand_before, line.unit) }} → <strong>{{ qty(line.qty_on_hand_after, line.unit) }}</strong>
              </td>
              <td class="p-3 text-right max-md:hidden">
                {{ line.avg_cost_before === null ? 'New' : peso(line.avg_cost_before) }} → <strong>{{ peso(line.avg_cost_after) }}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="grid gap-3 sm:grid-cols-3">
        <UiStatTile
          label="Value received incl. freight"
          :value="peso(preview.total_value)"
        />
        <UiStatTile
          label="Damaged, to claim"
          :value="peso(preview.damaged_value)"
          :tone="preview.damaged_value ? 'error' : 'default'"
        />
        <UiStatTile
          v-if="poAfter"
          label="Purchase order after posting"
          :value="poAfter"
          :tone="poAfter === 'Received' ? 'success' : 'warning'"
        />
      </div>
      <div class="flex justify-end gap-2">
        <UButton
          label="Back to counting"
          color="neutral"
          variant="outline"
          @click="step = 'count'"
        />
        <UButton
          label="Post receipt"
          color="primary"
          :loading="busy"
          @click="post"
        />
      </div>
    </template>

    <div
      v-else-if="step === 'done' && receipt"
      class="flex max-w-2xl flex-col gap-4 rounded-2xl bg-default p-6 ring ring-line"
    >
      <div class="flex items-center gap-3">
        <span class="flex size-12 items-center justify-center rounded-full bg-success-50 text-success">
          <UIcon
            name="i-lucide-check"
            class="size-7"
          />
        </span>
        <div>
          <div class="text-sm font-semibold text-success">
            Receipt posted
          </div>
          <div class="font-display text-2xl font-bold">
            {{ receipt.number }}
          </div>
        </div>
      </div>
      <p class="text-muted">
        DR {{ receipt.delivery_receipt_no }}{{ receipt.supplier_invoice_no ? ` · invoice ${receipt.supplier_invoice_no}` : '' }} · {{ peso(receipt.total_value) }} received{{ receipt.damaged_value ? ` · ${peso(receipt.damaged_value)} damaged went to Damaged for review` : '' }}.
      </p>
      <div class="flex flex-wrap gap-2">
        <UButton
          to="/purchasing"
          label="Back to purchase orders"
          color="secondary"
        />
        <UButton
          to="/stock"
          label="See stock"
          color="neutral"
          variant="outline"
        />
      </div>
    </div>
  </AppPagePanel>
</template>
