<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { Paginated, Product, ProductListMeta, ProductRef, ProductRow } from '~/types/api'

definePageMeta({ permission: 'manage-products' })

const api = useApi()
const { storeId, showsSeveral } = useStores()
const { load: loadCatalog } = useCatalog()
const { filter, category, brand, urlKey } = useProductFilters()
const search = ref('')
const page = ref(1)
/** The panel adds a product, or shows and edits the one that was opened. */
const { row: opened, record: selected, isOpen: panelOpen, open: openRecord, openNew, reload: reloadSelected, set: showRecord, close } = useRecordPanel<ProductRef, Product>(id => `/products/${id}`)
const dirty = ref(false)
const adjusting = ref<Product | null>(null)
const adjustOpen = useOpenWhile(adjusting)
const importOpen = ref(false)

watch([search, filter, category, brand, storeId], () => {
  page.value = 1
})

const { data, status, refresh } = useAsyncData('products', async () => {
  // First: a category or brand in the URL is checked against the catalog.
  await loadCatalog()

  return api.get<Paginated<ProductRow> & { meta: ProductListMeta }>('/products', {
    search: search.value || undefined,
    filter: filter.value,
    category_id: category.value,
    brand_id: brand.value,
    page: page.value,
    per_page: 50
  })
}, { watch: [search, urlKey, page] })

const columns: TableColumn<ProductRow>[] = [
  { accessorKey: 'name', header: 'Product', meta: mainColumn },
  { accessorKey: 'category', header: 'Category', meta: hideBelow['2xl'] },
  { accessorKey: 'brand', header: 'Brand', meta: hideBelow['2xl'] },
  { accessorKey: 'qty_available', header: () => h('span', { class: 'block text-right' }, 'Available') },
  { accessorKey: 'average_cost', header: () => h('span', { class: 'block text-right' }, 'Cost'), meta: hideBelow.md },
  { accessorKey: 'price', header: () => h('span', { class: 'block text-right' }, 'Price') },
  { accessorKey: 'margin_pct', header: () => h('span', { class: 'block text-right' }, 'Margin'), meta: hideBelow.xl },
  { accessorKey: 'stock_status', header: 'Status', meta: hideBelow.md },
  openColumn()
]

function show(product: ProductRef) {
  // Until its form is there nothing can be unsaved.
  dirty.value = false
  openRecord(product)
}

function open(_event: Event, row: TableRow<ProductRow>) {
  show(row.original)
}

async function onSaved(product: Product) {
  if (opened.value) {
    close()
  } else {
    // Stay on the new product, so its barcode label can be printed.
    search.value = ''
    showRecord(product)
    await navigateTo('/products')
  }
  refresh()
}

function onAdjusted() {
  adjusting.value = null
  // Current stock; what is typed in the form stays.
  reloadSelected()
  refresh()
}

const panelText = computed(() => {
  const product = opened.value

  return product
    ? { title: product.name, description: [product.sku, product.brand?.name, product.category?.name].filter(Boolean).join(' · ') }
    : { title: 'Add product', description: 'SKU, name and a selling price are required.' }
})

function availableClass(product: ProductRow): string {
  return product.stock_status === 'out' ? 'text-error' : product.stock_status === 'low' ? 'text-warning' : ''
}
</script>

<template>
  <AppPagePanel title="Products and pricing">
    <template #actions>
      <UButton
        label="Import"
        icon="i-lucide-upload"
        color="neutral"
        variant="outline"
        @click="importOpen = true"
      />
      <UButton
        label="Add product"
        icon="i-lucide-plus"
        color="primary"
        @click="openNew"
      />
    </template>

    <ProductsLevelTiles
      :counts="data?.meta.counts"
      :loading="status === 'pending' && !data"
    />

    <div class="flex min-w-0 flex-col gap-4">
      <ProductsFilterBar
        v-model:search="search"
        :by="['category', 'brand']"
        :loading="status === 'pending'"
        placeholder="Search name, brand, SKU, barcode"
        @pick="show"
      />

      <p
        v-if="data?.meta.is_close_match"
        class="text-sm text-muted"
      >
        No exact match for “{{ search }}”. Showing the closest.
      </p>

      <!-- Replaces the table: inside it the box would sit in another box. -->
      <UiLoadError
        v-if="status === 'error'"
        title="Products could not be loaded"
        @retry="refresh()"
      />
      <UEmpty
        v-else-if="data && !data.data.length && status !== 'pending'"
        icon="i-lucide-package-search"
        title="No products match"
        description="Try another search or filter."
      />
      <div
        v-else
        class="overflow-hidden rounded-2xl bg-default ring ring-line"
      >
        <UTable
          :data="data?.data ?? []"
          :columns="columns"
          :loading="status === 'pending'"
          :ui="{ th: 'px-2 first:ps-3', td: 'px-2 first:ps-3 py-2.5 text-[15px]' }"
          @select="open"
        >
          <template #body-top>
            <UiTableSkeleton
              v-if="status === 'pending' && !data?.data.length"
              :columns="columns"
              cell="px-2 first:ps-3"
            />
          </template>
          <template #name-cell="{ row }">
            <div class="flex flex-col">
              <span class="font-semibold whitespace-normal text-highlighted">{{ row.original.name }}</span>
              <span class="text-sm whitespace-normal text-muted">{{ row.original.sku }}<span class="2xl:hidden"><template v-if="row.original.brand"> · {{ row.original.brand.name }}</template> · {{ row.original.category?.name }}</span></span>
            </div>
          </template>
          <template #category-cell="{ row }">
            {{ row.original.category?.name }}
          </template>
          <template #brand-cell="{ row }">
            {{ row.original.brand?.name ?? '—' }}
          </template>
          <template #qty_available-cell="{ row }">
            <span
              class="block text-right font-bold"
              :class="availableClass(row.original)"
            >{{ qty(row.original.qty_available, row.original.unit) }}</span>
          </template>
          <template #average_cost-cell="{ row }">
            <span class="block text-right">{{ row.original.average_cost == null ? 'Not received' : peso(row.original.average_cost) }}</span>
          </template>
          <template #price-cell="{ row }">
            <span class="block text-right font-semibold">{{ peso(row.original.selling.price) }}</span>
            <span
              v-if="row.original.selling.is_store_price || (showsSeveral && row.original.has_store_prices)"
              class="block text-right text-sm text-muted"
            >{{ row.original.selling.is_store_price ? 'Store price' : 'Differs by store' }}</span>
          </template>
          <template #margin_pct-cell="{ row }">
            <span class="block text-right">{{ percent(row.original.margin_pct) }}</span>
          </template>
          <template #stock_status-cell="{ row }">
            <UiStockBadge :status="row.original.stock_status" />
          </template>
        </UTable>
      </div>

      <div
        v-if="(data?.meta.last_page ?? 1) > 1"
        class="flex justify-end"
      >
        <UPagination
          v-model:page="page"
          :total="data?.meta.total ?? 0"
          :items-per-page="data?.meta.per_page ?? 50"
        />
      </div>
    </div>

    <!-- Not dismissible while something is unsaved: a stray tap outside would throw it away. -->
    <USlideover
      v-model:open="panelOpen"
      :title="panelText.title"
      :description="panelText.description"
      :dismissible="!dirty"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-default' }"
    >
      <template #body>
        <UiPanelSkeleton
          v-if="opened && !selected"
          :sections="3"
        />
        <ProductsProductForm
          v-else
          :key="selected?.id ?? 'new'"
          v-model:dirty="dirty"
          :product="selected ?? undefined"
          @saved="onSaved"
          @cancel="close"
          @adjust="adjusting = selected"
          @open="show"
        />
      </template>
    </USlideover>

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
          @posted="onAdjusted"
          @cancel="adjusting = null"
        />
      </template>
    </USlideover>

    <ProductsImportModal
      v-model:open="importOpen"
      @imported="refresh"
    />
  </AppPagePanel>
</template>
