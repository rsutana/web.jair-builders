<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ActionResult, Paginated, Product, ProductListMeta, ProductOnHand, ProductOption, ProductRef, StockMovement } from '~/types/api'

// One page for all sections: the search survives going from one to another.
definePageMeta({ key: 'stock', permission: 'manage-stock' })

const api = useApi()
const auth = useAuthStore()
const route = useRoute()
const toast = useToast()
const { load: loadCatalog } = useCatalog()
const { filter, category, brand, supplier, urlKey, link } = useProductFilters()
const search = ref('')
/** Movements of only this product, picked in the search, until something else is typed. */
const ledgerProduct = ref<ProductOption | null>(null)
const page = ref(1)
const ledgerPage = ref(1)
/** Loaded when it opens: the count starts from what is in stock now. */
const { row: adjusting, record: adjustable, isOpen: adjustOpen, open: adjust, close: closeAdjust } = useRecordPanel<ProductRef, Product>(id => `/products/${id}`)
/** Damaged units of one product in one store. */
interface DamagedRow { product: ProductOnHand, store_id: number, store: string, qty: number, value: number }
const pendingDamaged = ref<{ row: DamagedRow, action: 'restore' | 'write-off' } | null>(null)
const { busy, run } = useAction()
const { storeId, showsSeveral } = useStores()
const confirmOpen = useOpenWhile(pendingDamaged)

const onHandColumns: TableColumn<ProductOnHand>[] = [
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

const onHandQuery = computed(() => ({
  view: 'stock',
  search: search.value || undefined,
  filter: filter.value,
  category_id: category.value,
  brand_id: brand.value,
  supplier_id: supplier.value,
  sort: sorting.value[0]?.id,
  direction: sorting.value[0]?.desc ? 'desc' : 'asc',
  is_active: 1,
  per_page: 50
}))
/** What was asked for, without the ids checked against the catalog: its arrival is no reason to ask again. */
const onHandKey = computed(() => JSON.stringify([search.value, urlKey.value, sorting.value]))

watch(onHandKey, () => {
  page.value = 1
})
watch(storeId, () => {
  page.value = 1
  ledgerPage.value = 1
})

const { data: stock, status: stockStatus, refresh: refreshStock } = useAsyncData('stock-onhand', async () => {
  // First: ids in the URL are checked against the catalog.
  await loadCatalog()

  return api.get<Paginated<ProductOnHand> & { meta: ProductListMeta }>('/products', { ...onHandQuery.value, page: page.value })
}, { watch: [onHandKey, page] })

// An adjustment can take the last product off the last page of a filtered list.
watch(stock, (list) => {
  if (list && page.value > list.meta.last_page) {
    page.value = list.meta.last_page
  }
})

const { data: damaged, status: damagedStatus, refresh: refreshDamaged } = useAsyncData('stock-damaged', () => api.get<Paginated<ProductOnHand>>('/products', { view: 'stock', filter: 'damaged', per_page: 200 }))

/** Under All stores a product can have damaged units in more than one: each is settled in its own store. */
const damagedRows = computed<DamagedRow[]>(() => (damaged.value?.data ?? []).flatMap(product => product.stores
  .filter(row => row.qty_damaged && (storeId.value === null || row.store_id === storeId.value))
  .map(row => ({ product, store_id: row.store_id, store: row.name, qty: row.qty_damaged, value: row.qty_damaged * (product.average_cost ?? 0) }))))

/** The product in each store that has it. */
function perStore(product: ProductOnHand) {
  return product.stores.filter(row => row.is_stocked || row.is_low)
}

const { sections, tab } = useTabSections('/stock', () => [
  { label: 'Stock levels', items: [
    { value: 'onhand', label: 'Stock on hand', icon: 'i-lucide-package' },
    { value: 'damaged', label: 'Damaged', icon: 'i-lucide-package-x', count: damaged.value?.meta.total }
  ] },
  { label: 'History', items: [
    { value: 'ledger', label: 'Movements', icon: 'i-lucide-history' }
  ] }
])

const { data: ledger, status: ledgerStatus, refresh: refreshLedger } = useAsyncData('stock-ledger', () => api.get<Paginated<StockMovement>>('/stock/movements', {
  ...(ledgerProduct.value ? { product_id: ledgerProduct.value.id } : { search: search.value || undefined }),
  page: ledgerPage.value,
  per_page: 50
}), { watch: [search, ledgerProduct, ledgerPage], immediate: tab.value === 'ledger' })

watch(tab, (value) => {
  if (value === 'ledger') {
    refreshLedger()
  }
})

const ledgerColumns = computed<TableColumn<StockMovement>[]>(() => [
  { accessorKey: 'created_at', header: 'When', meta: hideBelow.md },
  { accessorKey: 'reference_number', header: 'Document', meta: hideBelow['2xl'] },
  { accessorKey: 'type_label', header: 'Type', meta: hideBelow.md },
  { accessorKey: 'product', header: 'Product', meta: mainColumn },
  ...(showsSeveral.value ? [{ accessorKey: 'store', header: 'Store', meta: hideBelow['2xl'] } satisfies TableColumn<StockMovement>] : []),
  { accessorKey: 'qty_change', header: () => h('span', { class: 'block text-right' }, 'Change') },
  { accessorKey: 'balance_after', header: () => h('span', { class: 'block text-right' }, 'Balance') },
  { accessorKey: 'user', header: 'By', meta: hideBelow.xl }
])

function showMovements(product: ProductOption) {
  ledgerPage.value = 1
  search.value = product.name
  ledgerProduct.value = product
}

watch(search, (value) => {
  ledgerPage.value = 1
  if (value !== ledgerProduct.value?.name) {
    ledgerProduct.value = null
  }
})

function onHandClass(product: ProductOnHand): string {
  return product.stock_status === 'out' ? 'text-error' : product.stock_status === 'low' ? 'text-warning' : ''
}

function onPosted() {
  closeAdjust()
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
  const { row: { product, store_id, qty: amount, value }, action } = pendingDamaged.value
  await run(async () => {
    const result = await api.post<ActionResult<Product>>(`/stock/damaged/${product.id}/${action}`, { store_id })
    toast.add({
      title: action === 'restore' ? `${qty(amount, product.unit)} back to sellable stock` : `Wrote off ${qty(amount, product.unit)} (${peso(value)} at cost)`,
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
        <span
          v-if="stock"
          class="font-display text-xl font-extrabold"
        >{{ peso(stock.meta.stock_value) }}</span>
        <span
          v-else
          class="flex h-7 items-center"
          aria-hidden="true"
        ><USkeleton
          v-if="stockStatus !== 'error'"
          class="h-5 w-32"
        /></span>
      </div>
    </template>

    <div class="flex flex-col gap-5 xl:grid xl:grid-cols-[240px_1fr]">
      <UiSideNav
        label="Stock views"
        :groups="sections"
        :active="tab"
      />

      <div class="flex min-w-0 flex-col gap-4">
        <ProductsFilterBar
          v-if="tab === 'onhand'"
          v-model:search="search"
          :by="['level', 'category', 'brand', 'supplier']"
          :counts="stock?.meta.counts"
          :within="{ is_active: 1 }"
          :loading="stockStatus === 'pending'"
          placeholder="Search name, brand, SKU, barcode"
          @pick="adjust"
        />
        <ProductsSearchField
          v-else-if="tab === 'ledger'"
          v-model="search"
          show-all="movements"
          placeholder="Search product or document no."
          class="w-full sm:max-w-sm"
          label="Search movements"
          @pick="showMovements"
        />

        <p
          v-if="tab === 'onhand' && stock?.meta.is_close_match"
          class="text-sm text-muted"
        >
          No exact match for “{{ search }}”. Showing the closest.
        </p>

        <!-- Replaces the table: inside it the box would sit in another box. -->
        <UiLoadError
          v-if="tab === 'onhand' && stockStatus === 'error'"
          title="Stock could not be loaded"
          @retry="refreshStock()"
        />
        <UEmpty
          v-else-if="tab === 'onhand' && stock && !stock.data.length && stockStatus !== 'pending'"
          icon="i-lucide-package-search"
          title="No products match"
          description="Try another search or filter."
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
            <template #body-top>
              <UiTableSkeleton
                v-if="stockStatus === 'pending' && !stock?.data.length"
                :columns="onHandColumns"
                cell="px-2 first:ps-3"
              />
            </template>
            <template #name-cell="{ row }">
              <div class="flex flex-col">
                <span class="font-semibold whitespace-normal md:min-w-40 text-highlighted">{{ row.original.name }}</span>
                <span class="text-sm whitespace-normal text-muted">{{ row.original.sku }}<span class="md:hidden"> · reorder at {{ qty(row.original.reorder_level, row.original.unit) }}</span></span>
                <!-- One store low hides easily behind the total of the others. -->
                <span
                  v-if="showsSeveral"
                  class="flex flex-wrap gap-x-3 text-sm"
                >
                  <span
                    v-for="store in perStore(row.original)"
                    :key="store.store_id"
                    class="whitespace-nowrap"
                    :class="store.is_out ? 'text-error' : store.is_low ? 'text-warning' : 'text-muted'"
                  >{{ store.name }} <strong>{{ qty(store.qty_on_hand) }}</strong></span>
                </span>
              </div>
            </template>
            <template #qty_on_hand-cell="{ row }">
              <span
                class="block text-right font-bold"
                :class="onHandClass(row.original)"
              >{{ row.original.stock_status === 'not_stocked' && !row.original.qty_on_hand ? 'Not stocked' : qty(row.original.qty_on_hand, row.original.unit) }}</span>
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
                  class="min-h-11"
                  :ui="{ label: 'max-md:sr-only' }"
                  :aria-label="`Adjust ${row.original.name}`"
                  @click="adjust(row.original)"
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
          <UiLoadError
            v-if="ledgerStatus === 'error'"
            title="Movements could not be loaded"
            @retry="refreshLedger()"
          />
          <div
            v-else
            class="overflow-hidden rounded-2xl bg-default ring ring-line"
          >
            <UTable
              :data="ledger?.data ?? []"
              :columns="ledgerColumns"
              :loading="ledgerStatus === 'pending'"
              :ui="{ th: 'px-2 first:ps-3', td: 'px-2 first:ps-3 py-2.5 text-[15px]' }"
            >
              <template #body-top>
                <UiTableSkeleton
                  v-if="ledgerStatus === 'pending' && !ledger?.data.length"
                  :columns="ledgerColumns"
                  cell="px-2 first:ps-3"
                />
              </template>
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
                <span
                  v-if="showsSeveral"
                  class="block text-sm text-muted 2xl:hidden"
                >{{ row.original.store?.name }}</span>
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
              <template #store-cell="{ row }">
                {{ row.original.store?.name }}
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
          <UiLoadError
            v-if="damagedStatus === 'error'"
            title="Damaged stock could not be loaded"
            @retry="refreshDamaged()"
          />
          <UiListSkeleton v-else-if="damagedStatus === 'pending' && !damagedRows.length" />
          <UEmpty
            v-else-if="!damagedRows.length"
            icon="i-lucide-shield-check"
            title="Nothing in Damaged"
            description="Damaged returns and receipts land here for review."
          />
          <div
            v-for="row in damagedRows"
            :key="`${row.product.id}-${row.store_id}`"
            class="flex flex-wrap items-center gap-4 rounded-2xl bg-default p-4 ring ring-line"
          >
            <div class="flex min-w-0 flex-1 flex-col max-sm:basis-full">
              <span class="font-semibold">{{ row.product.name }}</span>
              <span class="text-sm text-muted"><template v-if="showsSeveral">{{ row.store }} · </template>{{ qty(row.qty, row.product.unit) }} damaged · {{ peso(row.value) }} at cost</span>
            </div>
            <UButton
              label="Back to sellable"
              icon="i-lucide-undo-2"
              color="success"
              variant="outline"
              @click="pendingDamaged = { row, action: 'restore' }"
            />
            <UButton
              label="Write off"
              icon="i-lucide-trash-2"
              color="error"
              variant="outline"
              @click="pendingDamaged = { row, action: 'write-off' }"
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
          v-if="adjustable"
          :key="adjustable.id"
          :product="adjustable"
          @posted="onPosted"
          @cancel="closeAdjust"
        />
        <UiPanelSkeleton
          v-else
          :sections="1"
        />
      </template>
    </USlideover>

    <UModal
      v-model:open="confirmOpen"
      :title="pendingDamaged?.action === 'restore' ? 'Move back to sellable stock?' : 'Write off damaged units?'"
      :description="pendingDamaged ? `${qty(pendingDamaged.row.qty, pendingDamaged.row.product.unit)} of ${pendingDamaged.row.product.name}${showsSeveral ? ` in ${pendingDamaged.row.store}` : ''}` + (pendingDamaged.action === 'write-off' ? ` (${peso(pendingDamaged.row.value)} at cost) leave the books.` : ' passed inspection.') : ''"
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
