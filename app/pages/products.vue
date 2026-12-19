<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { Paginated, Product, ProductListMeta } from '~/types/api'

definePageMeta({ permission: 'manage-products' })

type Filter = 'all' | 'low' | 'out' | 'nocost'

const api = useApi()
const { load: loadCatalog } = useCatalog()
const search = ref('')
const debouncedSearch = refDebounced(search, 250)
const filter = ref<Filter>('all')
const page = ref(1)
const selected = ref<Product | null>(null)
const panel = ref<'detail' | 'add' | null>(null)
const importOpen = ref(false)

watch([debouncedSearch, filter], () => {
  page.value = 1
})

const { data, status, refresh } = await useAsyncData('products', () => api.get<Paginated<Product> & { meta: ProductListMeta }>('/products', {
  search: debouncedSearch.value || undefined,
  filter: filter.value,
  page: page.value,
  per_page: 50
}), { watch: [debouncedSearch, filter, page] })

onMounted(loadCatalog)

const counts = computed(() => data.value?.meta.counts)
// Low and out use the icon and color of their UiStockBadge in the table.
const filters = computed(() => [
  { value: 'all' as const, label: 'All', icon: 'i-lucide-package', count: counts.value?.all },
  { value: 'low' as const, label: 'Low stock', icon: 'i-lucide-triangle-alert', tone: 'warning' as const, count: counts.value?.low },
  { value: 'out' as const, label: 'Out of stock', icon: 'i-lucide-circle-x', tone: 'error' as const, count: counts.value?.out },
  { value: 'nocost' as const, label: 'No cost yet', icon: 'i-lucide-circle-dollar-sign', count: counts.value?.nocost }
])

const columns: TableColumn<Product>[] = [
  { accessorKey: 'name', header: 'Product' },
  { accessorKey: 'category', header: 'Category', meta: hideBelow.xl },
  { accessorKey: 'qty_available', header: () => h('span', { class: 'block text-right' }, 'Available') },
  { accessorKey: 'average_cost', header: () => h('span', { class: 'block text-right' }, 'Cost'), meta: hideBelow.md },
  { accessorKey: 'price', header: () => h('span', { class: 'block text-right' }, 'Price') },
  { accessorKey: 'margin_pct', header: () => h('span', { class: 'block text-right' }, 'Margin'), meta: hideBelow.xl },
  { accessorKey: 'stock_status', header: 'Status', meta: hideBelow.md }
]

function open(_event: Event, row: TableRow<Product>) {
  selected.value = row.original
  panel.value = 'detail'
  api.get<Product>(`/products/${row.original.id}`).then((product) => {
    if (selected.value?.id === product.id) {
      selected.value = product
    }
  })
}

function onUpdated(product: Product) {
  selected.value = product
  refresh()
}

function onCreated(product: Product) {
  filter.value = 'all'
  search.value = ''
  selected.value = product
  panel.value = 'detail'
  refresh()
}

const slideoverOpen = useOpenWhile(panel)

function availableClass(product: Product): string {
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
        @click="panel = 'add'"
      />
    </template>

    <template #toolbar>
      <div class="flex w-full flex-wrap items-center gap-3 py-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Search name, SKU or scan barcode"
          class="w-full sm:max-w-xs"
          aria-label="Search products"
        />
        <UiChipGroup
          v-model="filter"
          :options="filters"
          label="Filter products"
          scroll
        />
      </div>
    </template>

    <div class="overflow-hidden rounded-2xl bg-default ring ring-line">
      <UTable
        :data="data?.data ?? []"
        :columns="columns"
        :loading="status === 'pending'"
        :ui="{ td: 'py-3 text-[15px] max-sm:px-3', th: 'text-sm max-sm:px-3' }"
        @select="open"
      >
        <template #name-cell="{ row }">
          <div class="flex flex-col">
            <span class="font-semibold whitespace-normal text-highlighted">{{ row.original.name }}</span>
            <span class="text-sm whitespace-normal text-muted">{{ row.original.sku }}<span class="xl:hidden"> · {{ row.original.category?.name }}</span></span>
          </div>
        </template>
        <template #category-cell="{ row }">
          {{ row.original.category?.name }}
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
          <span class="block text-right font-semibold">{{ peso(row.original.price) }}</span>
        </template>
        <template #margin_pct-cell="{ row }">
          <span class="block text-right">{{ percent(row.original.margin_pct) }}</span>
        </template>
        <template #stock_status-cell="{ row }">
          <UiStockBadge :status="row.original.stock_status" />
        </template>
        <template #empty>
          <UEmpty
            icon="i-lucide-package-search"
            title="No products match"
            description="Try another search or filter."
          />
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

    <USlideover
      v-model:open="slideoverOpen"
      :title="panel === 'add' ? 'Add product' : selected?.name"
      :description="panel === 'add' ? 'SKU, name and a selling price are required.' : `${selected?.sku} · ${selected?.category?.name ?? ''}`"
      :ui="{ content: 'max-w-xl', body: 'bg-concrete' }"
    >
      <template #body>
        <ProductsProductForm
          v-if="panel === 'add'"
          @created="onCreated"
          @cancel="panel = null"
        />
        <ProductsProductDetail
          v-else-if="selected"
          :product="selected"
          @updated="onUpdated"
        />
      </template>
    </USlideover>

    <ProductsImportModal
      v-model:open="importOpen"
      @imported="refresh"
    />
  </AppPagePanel>
</template>
