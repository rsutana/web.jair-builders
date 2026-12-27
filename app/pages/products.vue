<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { SideNavGroup } from '~/components/ui/SideNav.vue'
import type { Paginated, Product, ProductListMeta } from '~/types/api'

definePageMeta({ permission: 'manage-products' })

const api = useApi()
const route = useRoute()
const { categories, brands, load: loadCatalog } = useCatalog()
const search = ref('')
const debouncedSearch = refDebounced(search, 250)
const page = ref(1)
const selected = ref<Product | null>(null)
const panel = ref<'detail' | 'add' | 'edit' | null>(null)
const importOpen = ref(false)

// The filters live in the URL (?filter=&category=&brand=) so refresh, back and bookmarks work; an unknown value means all.
const filter = computed(() => ['low', 'out', 'nocost'].find(value => value === route.query.filter) ?? 'all')
const category = computed(() => categories.value.find(({ id }) => String(id) === route.query.category)?.id)
const brand = computed(() => brands.value.find(({ id }) => String(id) === route.query.brand)?.id)
const brandItems = computed(() => brands.value.map(({ id, name }) => ({ value: id, label: name })))

watch([debouncedSearch, filter, category, brand], () => {
  page.value = 1
})

// Before the product list: a category or brand in the URL is checked against the catalog.
await loadCatalog()

const { data, status, refresh } = await useAsyncData('products', () => api.get<Paginated<Product> & { meta: ProductListMeta }>('/products', {
  search: debouncedSearch.value || undefined,
  filter: filter.value,
  category_id: category.value,
  brand_id: brand.value,
  page: page.value,
  per_page: 50
}), { watch: [debouncedSearch, filter, category, brand, page] })

const counts = computed(() => data.value?.meta.counts)

/** The current filters with some changed; `undefined` drops one. */
function filterLink(change: { filter?: string, category?: number, brand?: number }) {
  return { path: '/products', query: { filter: filter.value === 'all' ? undefined : filter.value, category: category.value, brand: brand.value, ...change } }
}

/** Choices that work together, also with the brand: each link changes its own and keeps the others. */
const groups = computed<SideNavGroup[]>(() => [
  {
    label: 'Products',
    active: filter.value,
    items: [
      { value: 'all', label: 'All products', icon: 'i-lucide-package', count: counts.value?.all },
      { value: 'low', label: 'Low stock', icon: 'i-lucide-triangle-alert', count: counts.value?.low },
      { value: 'out', label: 'Out of stock', icon: 'i-lucide-circle-x', count: counts.value?.out },
      { value: 'nocost', label: 'No cost yet', icon: 'i-lucide-circle-dollar-sign', count: counts.value?.nocost }
    ].map(item => ({ ...item, to: filterLink({ filter: item.value === 'all' ? undefined : item.value }) }))
  },
  {
    label: 'Category',
    active: String(category.value ?? 'all'),
    items: [{ id: undefined, name: 'All categories', icon: 'i-lucide-tags' }, ...categories.value].map(({ id, name, icon }) => ({
      value: String(id ?? 'all'),
      label: name,
      icon: icon ?? DEFAULT_CATEGORY_ICON,
      to: filterLink({ category: id })
    }))
  }
])

const columns: TableColumn<Product>[] = [
  { accessorKey: 'name', header: 'Product', meta: mainColumn },
  { accessorKey: 'category', header: 'Category', meta: hideBelow['2xl'] },
  { accessorKey: 'qty_available', header: () => h('span', { class: 'block text-right' }, 'Available') },
  { accessorKey: 'average_cost', header: () => h('span', { class: 'block text-right' }, 'Cost'), meta: hideBelow.md },
  { accessorKey: 'price', header: () => h('span', { class: 'block text-right' }, 'Price') },
  { accessorKey: 'margin_pct', header: () => h('span', { class: 'block text-right' }, 'Margin'), meta: hideBelow.xl },
  { accessorKey: 'stock_status', header: 'Status', meta: hideBelow.md },
  openColumn()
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
  panel.value = 'detail'
  refresh()
}

async function onCreated(product: Product) {
  search.value = ''
  selected.value = product
  panel.value = 'detail'
  await navigateTo('/products')
  refresh()
}

const panelText = computed(() => {
  const product = selected.value

  return panel.value === 'add'
    ? { title: 'Add product', description: 'SKU, name and a selling price are required.' }
    : {
        title: panel.value === 'edit' ? `Edit ${product?.name}` : product?.name,
        description: [product?.sku, product?.brand?.name, product?.category?.name].filter(Boolean).join(' · ')
      }
})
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

    <div class="flex flex-col gap-5 xl:grid xl:grid-cols-[240px_1fr]">
      <UiSideNav
        label="Filter products"
        :groups="groups"
      />

      <div class="flex min-w-0 flex-col gap-4">
        <div class="flex flex-col gap-3 sm:flex-row">
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Search name, brand, SKU or scan barcode"
            class="w-full sm:max-w-sm"
            aria-label="Search products"
          />
          <USelectMenu
            v-if="brandItems.length"
            :model-value="brand"
            :items="brandItems"
            value-key="value"
            icon="i-lucide-badge-check"
            placeholder="All brands"
            :search-input="{ placeholder: 'Find brand' }"
            clear
            class="w-full sm:w-56"
            aria-label="Filter by brand"
            @update:model-value="id => navigateTo(filterLink({ brand: id ?? undefined }))"
          />
        </div>

        <!-- Replaces the table: inside it the box would sit in another box. -->
        <UEmpty
          v-if="data && !data.data.length"
          icon="i-lucide-package-search"
          title="No products match"
          description="Try another search or filter."
          :loading="status === 'pending'"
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
            <template #name-cell="{ row }">
              <div class="flex flex-col">
                <span class="font-semibold whitespace-normal text-highlighted">{{ row.original.name }}</span>
                <span class="text-sm whitespace-normal text-muted">{{ row.original.sku }}<template v-if="row.original.brand"> · {{ row.original.brand.name }}</template><span class="2xl:hidden"> · {{ row.original.category?.name }}</span></span>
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
    </div>

    <USlideover
      v-model:open="slideoverOpen"
      :title="panelText.title"
      :description="panelText.description"
      :ui="{ content: 'max-w-xl', body: 'bg-concrete' }"
    >
      <template #body>
        <ProductsProductForm
          v-if="panel === 'add'"
          @saved="onCreated"
          @cancel="panel = null"
        />
        <ProductsProductForm
          v-else-if="panel === 'edit' && selected"
          :product="selected"
          @saved="onUpdated"
          @cancel="panel = 'detail'"
        />
        <ProductsProductDetail
          v-else-if="selected"
          :product="selected"
          @updated="onUpdated"
          @edit="panel = 'edit'"
        />
      </template>
    </USlideover>

    <ProductsImportModal
      v-model:open="importOpen"
      @imported="refresh"
    />
  </AppPagePanel>
</template>
