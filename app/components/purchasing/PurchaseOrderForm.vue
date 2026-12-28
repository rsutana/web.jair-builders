<script setup lang="ts">
import type { Product, PurchaseOrder, ReorderSuggestion } from '~/types/api'

const emit = defineEmits<{ saved: [order: PurchaseOrder], cancel: [] }>()

const api = useApi()
const toast = useToast()
const { suppliers, load } = useCatalog()
const supplierId = ref<number | undefined>()
const dueDate = ref('')
const notes = ref('')
const lines = ref<{ product: Product, qty: string, cost: string }[]>([])
const suggestions = ref<ReorderSuggestion[]>([])
const { chosen: storeChosen, mustChoose, target: storeTarget, isMissing: isStoreMissing, payload: inStore } = useStoreChoice()
const { term: productSearch, results: productResults, clear: clearSearch } = useProductSearch(8, storeTarget)
const { busy, error, run } = useAction()
const savingAs = ref<'draft' | 'ordered' | null>(null)

onMounted(load)

// What to order depends on what the receiving store has.
watch([supplierId, storeTarget], async ([id, store_id]) => {
  suggestions.value = id && store_id ? (await api.get<{ data: ReorderSuggestion[] }>('/purchase-orders/suggestions', { supplier_id: id, store_id })).data : []
})

const supplierItems = computed(() => suppliers.value.map(s => ({ label: s.name, value: s.id })))
const total = computed(() => lines.value.reduce((sum, line) => sum + (Number.parseFloat(line.qty) || 0) * (Number.parseFloat(line.cost) || 0), 0))

function add(product: Product, suggested?: number) {
  if (lines.value.some(line => line.product.id === product.id)) {
    return
  }
  lines.value.push({ product, qty: suggested ? qtyNumber(suggested) : '', cost: product.average_cost != null ? String(product.average_cost) : '' })
  clearSearch()
}

async function save(status: 'draft' | 'ordered') {
  savingAs.value = status
  const order = await run(() => api.post<PurchaseOrder>('/purchase-orders', {
    ...inStore.value,
    supplier_id: supplierId.value,
    status,
    due_date: dueDate.value || null,
    notes: notes.value || null,
    lines: lines.value.map(line => ({ product_id: line.product.id, qty_ordered: Number.parseFloat(line.qty), unit_cost: Number.parseFloat(line.cost) }))
  }))
  if (order) {
    toast.add({ title: `${order.number} ${status === 'draft' ? 'saved as draft' : 'ordered'}`, description: 'Stock changes only when goods are received.', color: 'success', icon: 'i-lucide-check' })
    emit('saved', order)
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <UiStoreField
      v-if="mustChoose"
      v-model="storeChosen"
      label="Deliver to"
      :error="error?.field('store_id')"
    />
    <div class="grid grid-cols-2 gap-3">
      <UFormField
        label="Supplier"
        required
        :error="error?.field('supplier_id')"
      >
        <USelect
          v-model="supplierId"
          :items="supplierItems"
          placeholder="Pick a supplier"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Expected delivery">
        <UInput
          v-model="dueDate"
          type="date"
          class="w-full"
        />
      </UFormField>
    </div>

    <div
      v-if="suggestions.length"
      class="flex flex-col gap-2 rounded-2xl bg-primary-50 p-3"
    >
      <span class="text-sm font-semibold">From the reorder list</span>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="row in suggestions"
          :key="row.product.id"
          :label="`${row.product.name} · order ${qty(row.suggested, row.product.unit)}`"
          :ui="{ label: 'whitespace-normal text-left' }"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          :disabled="lines.some(l => l.product.id === row.product.id)"
          @click="add(row.product, row.suggested)"
        />
      </div>
    </div>

    <div class="relative">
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
            class="flex min-h-12 w-full items-center justify-between px-3 text-left hover:bg-sand"
            @click="add(product)"
          >
            <span>{{ product.name }} <span class="text-sm text-muted">· {{ product.sku }}</span></span>
            <span class="text-sm text-muted">{{ qty(product.qty_available, product.unit) }} available</span>
          </button>
        </li>
      </ul>
    </div>

    <ul class="flex flex-col gap-2">
      <li
        v-for="(line, index) in lines"
        :key="line.product.id"
        class="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[1fr_110px_130px_auto] rounded-xl bg-default p-3 ring ring-line"
      >
        <div class="flex flex-col max-sm:col-span-3">
          <span class="font-semibold">{{ line.product.name }}</span>
          <span class="text-sm text-muted">{{ qty(line.product.qty_available, line.product.unit) }} available · reorder at {{ qty(line.product.reorder_level, line.product.unit) }}</span>
        </div>
        <UFormField :label="`Qty (${line.product.unit})`">
          <UInput
            v-model="line.qty"
            inputmode="decimal"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Unit cost">
          <UInput
            v-model="line.cost"
            inputmode="decimal"
            class="w-full"
          />
        </UFormField>
        <UButton
          icon="i-lucide-x"
          :aria-label="`Remove ${line.product.name}`"
          color="error"
          variant="ghost"
          square
          @click="lines.splice(index, 1)"
        />
      </li>
    </ul>
    <UEmpty
      v-if="!lines.length"
      icon="i-lucide-list-plus"
      title="No lines yet"
      description="Pick a supplier to see its reorder list, or search for a product."
    />

    <UFormField label="Notes">
      <UInput
        v-model="notes"
        class="w-full"
      />
    </UFormField>

    <div class="flex flex-wrap items-center justify-end gap-2">
      <span class="basis-full font-display text-xl font-bold">{{ peso(total) }}</span>
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        @click="emit('cancel')"
      />
      <UButton
        label="Save draft"
        color="secondary"
        variant="outline"
        :loading="busy && savingAs === 'draft'"
        :disabled="!supplierId || !lines.length || isStoreMissing"
        @click="save('draft')"
      />
      <UButton
        label="Mark ordered"
        color="primary"
        :loading="busy && savingAs === 'ordered'"
        :disabled="!supplierId || !lines.length || isStoreMissing"
        @click="save('ordered')"
      />
    </div>
  </div>
</template>
