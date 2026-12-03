<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ActionResult, Paginated, Product, ProductListMeta, StockMovement } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

definePageMeta({ permission: 'manage-stock' })

type Tab = 'onhand' | 'ledger' | 'damaged'

const api = useApi()
const toast = useToast()
const tab = ref<Tab>('onhand')
const search = ref('')
const debouncedSearch = refDebounced(search, 250)
const ledgerPage = ref(1)
const adjusting = ref<Product | null>(null)
const pendingDamaged = ref<{ product: Product, action: 'restore' | 'write-off' } | null>(null)
const busy = ref(false)

const { data: stock, status: stockStatus, refresh: refreshStock } = await useAsyncData('stock-onhand', () => api.get<Paginated<Product> & { meta: ProductListMeta }>('/products', {
  search: debouncedSearch.value || undefined,
  is_active: 1,
  per_page: 200
}), { watch: [debouncedSearch] })

const { data: damaged, refresh: refreshDamaged } = await useAsyncData('stock-damaged', () => api.get<Paginated<Product>>('/products', { filter: 'damaged', per_page: 200 }))

const { data: ledger, status: ledgerStatus, refresh: refreshLedger } = await useAsyncData('stock-ledger', () => api.get<Paginated<StockMovement>>('/stock/movements', {
  search: debouncedSearch.value || undefined,
  page: ledgerPage.value,
  per_page: 50
}), { watch: [debouncedSearch, ledgerPage], immediate: false })

watch(tab, (value) => {
  if (value === 'ledger') {
    refreshLedger()
  }
}, { immediate: false })

const damagedCount = computed(() => stock.value?.meta.counts.damaged ?? 0)
const tabs = computed(() => [
  { value: 'onhand' as const, label: 'Stock on hand' },
  { value: 'ledger' as const, label: 'Movements' },
  { value: 'damaged' as const, label: 'Damaged', count: damagedCount.value }
])

const onHandColumns: TableColumn<Product>[] = [
  { accessorKey: 'name', header: 'Product' },
  { accessorKey: 'qty_on_hand', header: () => h('span', { class: 'block text-right' }, 'On hand') },
  { accessorKey: 'reorder_level', header: () => h('span', { class: 'block text-right' }, 'Reorder at') },
  { accessorKey: 'qty_damaged', header: () => h('span', { class: 'block text-right' }, 'Damaged') },
  { accessorKey: 'stock_value', header: () => h('span', { class: 'block text-right' }, 'Value at cost') },
  { id: 'actions', header: () => h('span', { class: 'sr-only' }, 'Actions') }
]

const ledgerColumns: TableColumn<StockMovement>[] = [
  { accessorKey: 'created_at', header: 'When' },
  { accessorKey: 'reference_number', header: 'Document' },
  { accessorKey: 'type_label', header: 'Type' },
  { accessorKey: 'product', header: 'Product' },
  { accessorKey: 'qty_change', header: () => h('span', { class: 'block text-right' }, 'Change') },
  { accessorKey: 'balance_after', header: () => h('span', { class: 'block text-right' }, 'Balance') },
  { accessorKey: 'user', header: 'By' }
]

function onHandClass(product: Product): string {
  return product.qty_on_hand <= 0 ? 'text-error' : product.qty_on_hand < product.reorder_level ? 'text-warning' : ''
}

function onPosted() {
  adjusting.value = null
  refreshStock()
  if (tab.value === 'ledger') {
    refreshLedger()
  }
}

async function confirmDamaged() {
  if (!pendingDamaged.value) {
    return
  }
  const { product, action } = pendingDamaged.value
  busy.value = true
  try {
    const result = await api.post<ActionResult<Product>>(`/stock/damaged/${product.id}/${action}`)
    toast.add({
      title: action === 'restore' ? `${qty(product.qty_damaged, product.unit)} back to sellable stock` : `Wrote off ${qty(product.qty_damaged, product.unit)} (${peso(product.damaged_value)} at cost)`,
      description: `Logged as ${result.number}`,
      color: 'success',
      icon: 'i-lucide-check'
    })
    pendingDamaged.value = null
    await Promise.all([refreshDamaged(), refreshStock()])
  } catch (caught) {
    toast.add({ title: (caught as ApiError).message, color: 'error' })
  } finally {
    busy.value = false
  }
}

const adjustOpen = computed({
  get: () => adjusting.value !== null,
  set: (value) => {
    if (!value) {
      adjusting.value = null
    }
  }
})
const confirmOpen = computed({
  get: () => pendingDamaged.value !== null,
  set: (value) => {
    if (!value) {
      pendingDamaged.value = null
    }
  }
})
</script>

<template>
  <AppPagePanel title="Stock">
    <template #actions>
      <div class="hidden flex-col items-end sm:flex">
        <span class="text-xs font-semibold text-muted">Inventory value at average cost</span>
        <span class="font-display text-xl font-extrabold">{{ peso(stock?.meta.stock_value) }}</span>
      </div>
    </template>

    <template #toolbar>
      <div class="flex w-full flex-wrap items-center gap-3 py-2">
        <UiChipGroup
          v-model="tab"
          :options="tabs"
          label="Stock views"
        />
        <UInput
          v-if="tab !== 'damaged'"
          v-model="search"
          icon="i-lucide-search"
          :placeholder="tab === 'ledger' ? 'Search product or document no.' : 'Search name or SKU'"
          class="ms-auto w-full max-w-xs"
          aria-label="Search stock"
        />
      </div>
    </template>

    <div
      v-if="tab === 'onhand'"
      class="overflow-hidden rounded-2xl bg-default ring ring-line"
    >
      <UTable
        :data="stock?.data ?? []"
        :columns="onHandColumns"
        :loading="stockStatus === 'pending'"
        :ui="{ td: 'py-2.5 text-[15px]' }"
      >
        <template #name-cell="{ row }">
          <div class="flex flex-col">
            <span class="font-semibold text-highlighted">{{ row.original.name }}</span>
            <span class="text-sm text-muted">{{ row.original.sku }}</span>
          </div>
        </template>
        <template #qty_on_hand-cell="{ row }">
          <span
            class="block text-right font-bold"
            :class="onHandClass(row.original)"
          >{{ qty(row.original.qty_on_hand, row.original.unit) }}</span>
        </template>
        <template #reorder_level-cell="{ row }">
          <span class="block text-right">{{ qty(row.original.reorder_level, row.original.unit) }}</span>
        </template>
        <template #qty_damaged-cell="{ row }">
          <span class="block text-right">{{ row.original.qty_damaged ? qty(row.original.qty_damaged, row.original.unit) : '—' }}</span>
        </template>
        <template #stock_value-cell="{ row }">
          <span class="block text-right">{{ peso(row.original.stock_value) }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end">
            <UButton
              label="Adjust"
              icon="i-lucide-sliders-horizontal"
              color="secondary"
              variant="outline"
              @click="adjusting = row.original"
            />
          </div>
        </template>
      </UTable>
    </div>

    <template v-else-if="tab === 'ledger'">
      <div class="overflow-hidden rounded-2xl bg-default ring ring-line">
        <UTable
          :data="ledger?.data ?? []"
          :columns="ledgerColumns"
          :loading="ledgerStatus === 'pending'"
          :ui="{ td: 'py-2.5 text-[15px]' }"
        >
          <template #created_at-cell="{ row }">
            <span class="whitespace-nowrap">{{ when(row.original.created_at) }}</span>
          </template>
          <template #reference_number-cell="{ row }">
            <span class="font-mono text-sm">{{ row.original.reference_number ?? '—' }}</span>
          </template>
          <template #type_label-cell="{ row }">
            <UBadge
              :label="row.original.type_label"
              :color="row.original.bucket === 'damaged' ? 'error' : 'neutral'"
              variant="soft"
            />
          </template>
          <template #product-cell="{ row }">
            {{ row.original.product?.name }}
          </template>
          <template #qty_change-cell="{ row }">
            <span
              class="block text-right font-bold"
              :class="row.original.qty_change < 0 ? 'text-error' : 'text-success'"
            >{{ signedQty(row.original.qty_change, row.original.product?.unit) }}</span>
          </template>
          <template #balance_after-cell="{ row }">
            <span class="block text-right">{{ qty(row.original.balance_after, row.original.bucket === 'damaged' ? 'damaged' : row.original.product?.unit) }}</span>
          </template>
          <template #user-cell="{ row }">
            <div class="flex flex-col">
              <span>{{ row.original.user?.name ?? 'System' }}</span>
              <span
                v-if="row.original.note"
                class="text-sm text-muted"
              >{{ row.original.note }}</span>
            </div>
          </template>
          <template #empty>
            <UEmpty
              icon="i-lucide-history"
              title="No movements yet"
            />
          </template>
        </UTable>
      </div>
      <div
        v-if="(ledger?.meta.last_page ?? 1) > 1"
        class="flex justify-end"
      >
        <UPagination
          v-model:page="ledgerPage"
          :total="ledger?.meta.total ?? 0"
          :items-per-page="ledger?.meta.per_page ?? 50"
        />
      </div>
    </template>

    <div
      v-else
      class="flex flex-col gap-3"
    >
      <UEmpty
        v-if="!damaged?.data.length"
        icon="i-lucide-shield-check"
        title="Nothing in Damaged"
        description="Damaged returns and receipts land here for review."
      />
      <div
        v-for="product in damaged?.data ?? []"
        :key="product.id"
        class="flex flex-wrap items-center gap-4 rounded-2xl bg-default p-4 ring ring-line"
      >
        <div class="flex min-w-0 flex-1 flex-col">
          <span class="font-semibold">{{ product.name }}</span>
          <span class="text-sm text-muted">{{ qty(product.qty_damaged, product.unit) }} damaged · {{ peso(product.damaged_value) }} at cost</span>
        </div>
        <UButton
          label="Back to sellable"
          icon="i-lucide-undo-2"
          color="success"
          variant="outline"
          @click="pendingDamaged = { product, action: 'restore' }"
        />
        <UButton
          label="Write off"
          icon="i-lucide-trash-2"
          color="error"
          variant="outline"
          @click="pendingDamaged = { product, action: 'write-off' }"
        />
      </div>
    </div>

    <USlideover
      v-model:open="adjustOpen"
      :title="`Adjust ${adjusting?.name ?? ''}`"
      :description="adjusting?.sku"
      :ui="{ content: 'max-w-lg', body: 'bg-concrete' }"
    >
      <template #body>
        <StockAdjustPanel
          v-if="adjusting"
          :product="adjusting"
          @posted="onPosted"
          @cancel="adjusting = null"
        />
      </template>
    </USlideover>

    <UModal
      v-model:open="confirmOpen"
      :title="pendingDamaged?.action === 'restore' ? 'Move back to sellable stock?' : 'Write off damaged units?'"
      :description="pendingDamaged ? `${qty(pendingDamaged.product.qty_damaged, pendingDamaged.product.unit)} of ${pendingDamaged.product.name}` + (pendingDamaged.action === 'write-off' ? ` (${peso(pendingDamaged.product.damaged_value)} at cost) leave the books.` : ' passed inspection.') : ''"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            @click="pendingDamaged = null"
          />
          <UButton
            :label="pendingDamaged?.action === 'restore' ? 'Move to sellable' : 'Write off'"
            :color="pendingDamaged?.action === 'restore' ? 'success' : 'error'"
            :loading="busy"
            @click="confirmDamaged"
          />
        </div>
      </template>
    </UModal>
  </AppPagePanel>
</template>
