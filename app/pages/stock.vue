<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ActionResult, Paginated, Product, ProductListMeta, StockMovement } from '~/types/api'

definePageMeta({ permission: 'manage-stock' })

const api = useApi()
const auth = useAuthStore()
const route = useRoute()
const toast = useToast()
const { categoryItems, brands, suppliers, load: loadCatalog } = useCatalog()
const { filter, category, brand, supplier, levels, link } = useProductFilters()
const search = ref('')
const debouncedSearch = refDebounced(search, 250)
const page = ref(1)
const ledgerPage = ref(1)
const adjusting = ref<Product | null>(null)
const pendingDamaged = ref<{ product: Product, action: 'restore' | 'write-off' } | null>(null)
const { busy, run } = useAction()
const adjustOpen = useOpenWhile(adjusting)
const confirmOpen = useOpenWhile(pendingDamaged)

const onHandColumns: TableColumn<Product>[] = [
  { accessorKey: 'name', header: sortHeader('Product'), enableSorting: true, sortDescFirst: false, meta: mainColumn },
  // The first press shows the lowest stock: that is what needs attention.
  { accessorKey: 'qty_on_hand', header: sortHeader('On hand', 'right'), enableSorting: true, sortDescFirst: false },
  { accessorKey: 'reorder_level', header: sortHeader('Reorder at', 'right'), enableSorting: true, sortDescFirst: true, meta: hideBelow.md },
  { accessorKey: 'qty_damaged', header: sortHeader('Damaged', 'right'), enableSorting: true, sortDescFirst: true, meta: hideBelow.md },
  // The API refuses this order to users who can't see costs.
  auth.can('view-cost')
    ? { accessorKey: 'stock_value', header: sortHeader('Value at cost', 'right'), enableSorting: true, sortDescFirst: true, meta: hideBelow.md }
    : { accessorKey: 'stock_value', header: () => h('span', { class: 'block text-right' }, 'Value at cost'), meta: hideBelow.md },
  { id: 'actions', header: () => h('span', { class: 'sr-only' }, 'Actions') }
]

/** The order, in the URL as `?sort=&direction=desc`; the server sorts, so it covers every page. */
const sorting = computed<{ id: string, desc: boolean }[]>({
  get: () => {
    const column = onHandColumns.find(column => column.enableSorting && 'accessorKey' in column && column.accessorKey === route.query.sort)

    return column ? [{ id: String(route.query.sort), desc: route.query.direction === 'desc' }] : [{ id: 'name', desc: false }]
  },
  set: ([order]) => {
    navigateTo(link({ sort: order?.id, direction: order?.desc ? 'desc' : undefined }))
  }
})

const pickers = computed(() => [
  { key: 'category', value: category.value, items: categoryItems.value, placeholder: 'All categories', icon: 'i-lucide-tags' },
  { key: 'brand', value: brand.value, items: brands.value.map(({ id, name }) => ({ value: id, label: name })), placeholder: 'All brands', icon: 'i-lucide-badge-check' },
  { key: 'supplier', value: supplier.value, items: suppliers.value.map(({ id, name }) => ({ value: id, label: name })), placeholder: 'All suppliers', icon: 'i-lucide-truck' }
].filter(({ items }) => items.length))

const onHandQuery = computed(() => ({
  search: debouncedSearch.value || undefined,
  filter: filter.value,
  category_id: category.value,
  brand_id: brand.value,
  supplier_id: supplier.value,
  sort: sorting.value[0]?.id,
  direction: sorting.value[0]?.desc ? 'desc' : 'asc',
  is_active: 1,
  per_page: 50
}))
const onHandKey = computed(() => JSON.stringify(onHandQuery.value))

watch(onHandKey, () => {
  page.value = 1
})

// Before the list: ids in the URL are checked against the catalog.
await loadCatalog()

const { data: stock, status: stockStatus, refresh: refreshStock } = await useAsyncData('stock-onhand', () => api.get<Paginated<Product> & { meta: ProductListMeta }>('/products', { ...onHandQuery.value, page: page.value }), { watch: [onHandKey, page] })

// An adjustment can take the last product off the last page of a filtered list.
watch(stock, (list) => {
  if (list && page.value > list.meta.last_page) {
    page.value = list.meta.last_page
  }
})

const { data: damaged, refresh: refreshDamaged } = await useAsyncData('stock-damaged', () => api.get<Paginated<Product>>('/products', { filter: 'damaged', per_page: 200 }))

const { sections, tab } = useTabSections(() => [
  { label: 'Stock levels', items: [
    { value: 'onhand', label: 'Stock on hand', icon: 'i-lucide-package' },
    { value: 'damaged', label: 'Damaged', icon: 'i-lucide-package-x', count: damaged.value?.meta.total ?? 0 }
  ] },
  { label: 'History', items: [
    { value: 'ledger', label: 'Movements', icon: 'i-lucide-history' }
  ] }
])

const { data: ledger, status: ledgerStatus, refresh: refreshLedger } = await useAsyncData('stock-ledger', () => api.get<Paginated<StockMovement>>('/stock/movements', {
  search: debouncedSearch.value || undefined,
  page: ledgerPage.value,
  per_page: 50
}), { watch: [debouncedSearch, ledgerPage], immediate: tab.value === 'ledger' })

watch(tab, (value) => {
  if (value === 'ledger') {
    refreshLedger()
  }
})

const ledgerColumns: TableColumn<StockMovement>[] = [
  { accessorKey: 'created_at', header: 'When', meta: hideBelow.md },
  { accessorKey: 'reference_number', header: 'Document', meta: hideBelow['2xl'] },
  { accessorKey: 'type_label', header: 'Type', meta: hideBelow.md },
  { accessorKey: 'product', header: 'Product', meta: mainColumn },
  { accessorKey: 'qty_change', header: () => h('span', { class: 'block text-right' }, 'Change') },
  { accessorKey: 'balance_after', header: () => h('span', { class: 'block text-right' }, 'Balance') },
  { accessorKey: 'user', header: 'By', meta: hideBelow.xl }
]

function onHandClass(product: Product): string {
  return product.stock_status === 'out' ? 'text-error' : product.stock_status === 'low' ? 'text-warning' : ''
}

function onPosted() {
  adjusting.value = null
  refreshStock()
  refreshDamaged()
  if (tab.value === 'ledger') {
    refreshLedger()
  }
}

async function confirmDamaged() {
  if (!pendingDamaged.value) {
    return
  }
  const { product, action } = pendingDamaged.value
  await run(async () => {
    const result = await api.post<ActionResult<Product>>(`/stock/damaged/${product.id}/${action}`)
    toast.add({
      title: action === 'restore' ? `${qty(product.qty_damaged, product.unit)} back to sellable stock` : `Wrote off ${qty(product.qty_damaged, product.unit)} (${peso(product.damaged_value)} at cost)`,
      description: `Logged as ${result.number}`,
      color: 'success',
      icon: 'i-lucide-check'
    })
    pendingDamaged.value = null
    await Promise.all([refreshDamaged(), refreshStock()])
  })
}
</script>

<template>
  <AppPagePanel title="Stock">
    <template #actions>
      <div class="flex items-center justify-between md:flex-col md:items-end">
        <span class="text-xs font-semibold text-muted">Inventory value at average cost</span>
        <span class="font-display text-xl font-extrabold">{{ peso(stock?.meta.stock_value) }}</span>
      </div>
    </template>

    <div class="flex flex-col gap-5 xl:grid xl:grid-cols-[240px_1fr]">
      <UiSideNav
        label="Stock views"
        :groups="sections"
        :active="tab"
      />

      <div class="flex min-w-0 flex-col gap-4">
        <UiChipGroup
          v-if="tab === 'onhand'"
          :model-value="filter"
          :options="levels(stock?.meta.counts)"
          label="Filter by stock level"
          scroll
          @update:model-value="value => navigateTo(link({ filter: value }))"
        />
        <div
          v-if="tab !== 'damaged'"
          class="flex flex-col gap-3 sm:flex-row sm:flex-wrap"
        >
          <UInput
            v-model="search"
            icon="i-lucide-search"
            :placeholder="tab === 'ledger' ? 'Search product or document no.' : 'Search name or SKU'"
            class="w-full sm:max-w-sm sm:min-w-52 sm:flex-1"
            aria-label="Search stock"
          />
          <template v-if="tab === 'onhand'">
            <USelectMenu
              v-for="picker in pickers"
              :key="picker.key"
              :model-value="picker.value"
              :items="picker.items"
              value-key="value"
              :icon="picker.icon"
              :placeholder="picker.placeholder"
              :search-input="{ placeholder: `Find ${picker.key}` }"
              clear
              class="w-full sm:w-auto sm:min-w-40 sm:flex-1"
              :aria-label="`Filter by ${picker.key}`"
              @update:model-value="id => navigateTo(link({ [picker.key]: id }))"
            />
          </template>
        </div>

        <!-- Replaces the table: inside it the box would sit in another box. -->
        <UEmpty
          v-if="tab === 'onhand' && stock && !stock.data.length"
          icon="i-lucide-package-search"
          title="No products match"
          description="Try another search or filter."
          :loading="stockStatus === 'pending'"
        />
        <div
          v-else-if="tab === 'onhand'"
          class="overflow-hidden rounded-2xl bg-default ring ring-line"
        >
          <UTable
            v-model:sorting="sorting"
            :sorting-options="{ manualSorting: true, enableSortingRemoval: false, enableMultiSort: false }"
            :data="stock?.data ?? []"
            :columns="onHandColumns"
            :loading="stockStatus === 'pending'"
            :ui="{ th: 'px-2 first:ps-3', td: 'px-2 first:ps-3 py-2.5 text-[15px]' }"
          >
            <template #name-cell="{ row }">
              <div class="flex flex-col">
                <span class="font-semibold whitespace-normal md:min-w-40 text-highlighted">{{ row.original.name }}</span>
                <span class="text-sm whitespace-normal text-muted">{{ row.original.sku }}<span class="md:hidden"> · reorder at {{ qty(row.original.reorder_level, row.original.unit) }}</span></span>
              </div>
            </template>
            <template #qty_on_hand-cell="{ row }">
              <span
                class="block text-right font-bold"
                :class="onHandClass(row.original)"
              >{{ qty(row.original.qty_on_hand, row.original.unit) }}</span>
              <span
                v-if="row.original.qty_reserved"
                class="block text-right text-sm text-muted"
              >{{ qty(row.original.qty_available, row.original.unit) }} available</span>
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
                  class="min-h-10"
                  :ui="{ label: 'max-md:sr-only' }"
                  :aria-label="`Adjust ${row.original.name}`"
                  @click="adjusting = row.original"
                />
              </div>
            </template>
          </UTable>
        </div>
        <div
          v-if="tab === 'onhand' && (stock?.meta.last_page ?? 1) > 1"
          class="flex justify-end"
        >
          <UPagination
            v-model:page="page"
            :total="stock?.meta.total ?? 0"
            :items-per-page="stock?.meta.per_page ?? 50"
          />
        </div>

        <template v-if="tab === 'ledger'">
          <div class="overflow-hidden rounded-2xl bg-default ring ring-line">
            <UTable
              :data="ledger?.data ?? []"
              :columns="ledgerColumns"
              :loading="ledgerStatus === 'pending'"
              :ui="{ th: 'px-2 first:ps-3', td: 'px-2 first:ps-3 py-2.5 text-[15px]' }"
            >
              <template #created_at-cell="{ row }">
                <span class="block whitespace-nowrap">{{ when(row.original.created_at) }}</span>
                <span class="block font-mono text-sm whitespace-nowrap 2xl:hidden">{{ row.original.reference_number }}</span>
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
                <span class="block whitespace-normal md:min-w-32">{{ row.original.product?.name }}</span>
                <span class="block text-sm whitespace-normal md:hidden">{{ row.original.type_label }} · {{ when(row.original.created_at) }}</span>
                <span
                  v-if="row.original.reference_number"
                  class="block font-mono text-xs whitespace-nowrap md:hidden"
                >{{ row.original.reference_number }}</span>
                <span
                  v-if="row.original.user || row.original.note"
                  class="block text-sm whitespace-normal xl:hidden"
                >{{ [row.original.user?.name, row.original.note].filter(Boolean).join(' · ') }}</span>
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
                  <span class="whitespace-normal">{{ row.original.user?.name ?? 'System' }}</span>
                  <span
                    v-if="row.original.note"
                    class="text-sm whitespace-normal text-muted"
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
          v-if="tab === 'damaged'"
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
            <div class="flex min-w-0 flex-1 flex-col max-sm:basis-full">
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
