<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { Paginated, Sale } from '~/types/api'
import type { DayRange } from '~/utils/format'

definePageMeta({
  permission: 'view-own-sales',
  // Clerks come from the POS and have no other back-office page: they keep its header instead of the sidebar.
  middleware: () => {
    if (!useHasBackOffice()) {
      setPageLayout('counter')
    }
  }
})

const api = useApi()
const auth = useAuthStore()
const { run } = useAction()
const { storeId, showsSeveral } = useStores()
const hasBackOffice = useHasBackOffice()
const search = ref('')
const debounced = refDebounced(search, 250)
const page = ref(1)
const selected = ref<Sale | null>(null)
const panelOpen = ref(false)
const returning = ref(false)

const PERIODS = [
  { value: 'today' as const, label: 'Today', icon: 'i-lucide-sun', empty: 'No sales yet today' },
  { value: 'yesterday' as const, label: 'Yesterday', icon: 'i-lucide-history', empty: 'No sales yesterday' },
  { value: 'week' as const, label: 'This week', icon: 'i-lucide-calendar-range', empty: 'No sales this week' },
  { value: 'month' as const, label: 'This month', icon: 'i-lucide-calendar-days', empty: 'No sales this month' }
]

const { periods, period, customRange, query: periodQuery, pick, pickRange } = usePeriodQuery(PERIODS, 'today')
const emptyTitle = computed(() => PERIODS.find(({ value }) => value === period.value)?.empty ?? 'No sales on these days')
/** A search covers every day, so no period is highlighted meanwhile. */
const searching = computed(() => !!search.value.trim())

function pickPeriod(value: typeof period.value | null | undefined) {
  search.value = ''
  pick(value)
}

function pickDays(range: DayRange | undefined) {
  search.value = ''
  pickRange(range)
}

watch([periodQuery, debounced, storeId], () => {
  page.value = 1
})

const { data: list, status, refresh } = useAsyncData('sales-list', () => api.get<Paginated<Sale>>('/sales', {
  ...periodQuery.value,
  search: debounced.value.trim() || undefined,
  page: page.value,
  per_page: 50
}), { watch: [periodQuery, debounced, page] })

const columns = computed<TableColumn<Sale>[]>(() => [
  { accessorKey: 'number', header: 'Receipt', meta: mainColumn },
  { accessorKey: 'created_at', header: 'When', meta: hideBelow.md },
  { accessorKey: 'customer', header: 'Customer', meta: hideBelow.md },
  ...(auth.can('view-all-sales') ? [{ accessorKey: 'cashier', header: 'Cashier', meta: hideBelow.xl } satisfies TableColumn<Sale>] : []),
  ...(showsSeveral.value ? [{ accessorKey: 'store', header: 'Store', meta: hideBelow.md } satisfies TableColumn<Sale>] : []),
  { accessorKey: 'payment_method_label', header: 'Payment', meta: hideBelow.xl },
  { accessorKey: 'total', header: () => h('span', { class: 'block text-right' }, 'Total') },
  { accessorKey: 'display_status', header: 'Status', meta: hideBelow.md },
  openColumn()
])

/** Shows what the row knows at once; items and returns follow. */
async function open(_event: Event, row: TableRow<Sale>) {
  const { id } = row.original
  selected.value = row.original
  returning.value = false
  panelOpen.value = true

  const sale = await run(() => api.get<Sale>(`/sales/${id}`))
  if (selected.value?.id !== id) {
    return
  }
  if (sale) {
    selected.value = sale
  } else {
    panelOpen.value = false
  }
}

function onChanged(sale: Sale) {
  selected.value = sale
  refresh()
}
</script>

<template>
  <AppPagePanel
    title="Sales & returns"
    :description="auth.can('view-all-sales') ? undefined : 'Only sales you rang up are shown.'"
    :is-counter="!hasBackOffice"
  >
    <div class="flex min-w-0 flex-col gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Find by receipt number"
          class="w-full sm:max-w-xs"
          aria-label="Find sale by receipt number, any day"
        />
        <UiChipGroup
          :model-value="searching ? null : period"
          :options="periods"
          label="Period"
          scroll
          @update:model-value="pickPeriod"
        >
          <UiDateRange
            :model-value="searching ? undefined : customRange"
            @update:model-value="pickDays"
          />
        </UiChipGroup>
      </div>

      <!-- Replaces the table: inside it the box would sit in another box. -->
      <UiLoadError
        v-if="status === 'error'"
        title="Sales could not be loaded"
        @retry="refresh()"
      />
      <UEmpty
        v-else-if="list && !list.data.length && status !== 'pending'"
        icon="i-lucide-receipt"
        :title="searching ? 'No sales match' : emptyTitle"
        :description="searching ? 'Check the receipt number. The search covers every day.' : 'Pick another period, or search by receipt number.'"
      />
      <div
        v-else
        class="overflow-hidden rounded-2xl bg-default ring ring-line"
      >
        <UTable
          :data="list?.data ?? []"
          :columns="columns"
          :loading="status === 'pending'"
          :ui="{ th: 'px-2 first:ps-4', td: 'px-2 first:ps-4 py-3 text-[15px]' }"
          @select="open"
        >
          <template #body-top>
            <UiTableSkeleton
              v-if="status === 'pending' && !list?.data.length"
              :columns="columns"
            />
          </template>
          <template #number-cell="{ row }">
            <div class="flex flex-col">
              <span class="font-semibold text-highlighted">{{ row.original.number }}</span>
              <span class="text-sm whitespace-normal text-muted md:hidden">{{ when(row.original.created_at) }}<template v-if="showsSeveral"> · {{ row.original.store?.name }}</template> · {{ row.original.customer?.name }} · {{ row.original.payment_method_label }}</span>
              <UBadge
                :label="SALE_STATUS[row.original.display_status].label"
                :color="SALE_STATUS[row.original.display_status].color"
                :icon="SALE_STATUS[row.original.display_status].icon"
                variant="soft"
                class="mt-1.5 self-start md:hidden"
              />
            </div>
          </template>
          <template #created_at-cell="{ row }">
            {{ when(row.original.created_at) }}
          </template>
          <template #customer-cell="{ row }">
            <div class="flex flex-col">
              <span class="whitespace-normal">{{ row.original.customer?.name }}</span>
              <span class="text-sm whitespace-normal xl:hidden">{{ row.original.payment_method_label }}</span>
            </div>
          </template>
          <template #store-cell="{ row }">
            <span class="whitespace-normal">{{ row.original.store?.name }}</span>
          </template>
          <template #cashier-cell="{ row }">
            {{ row.original.cashier?.name }}
          </template>
          <template #total-cell="{ row }">
            <span
              class="block text-right font-semibold"
              :class="row.original.display_status === 'voided' ? 'text-muted line-through' : 'text-highlighted'"
            >{{ peso(row.original.total) }}</span>
          </template>
          <template #display_status-cell="{ row }">
            <UBadge
              :label="SALE_STATUS[row.original.display_status].label"
              :color="SALE_STATUS[row.original.display_status].color"
              :icon="SALE_STATUS[row.original.display_status].icon"
              variant="soft"
            />
          </template>
        </UTable>
      </div>

      <div
        v-if="(list?.meta.last_page ?? 1) > 1"
        class="flex justify-end"
      >
        <UPagination
          v-model:page="page"
          :total="list?.meta.total ?? 0"
          :items-per-page="list?.meta.per_page ?? 50"
        />
      </div>
    </div>

    <!-- Not dismissible during a return: a stray tap outside would throw away the quantities. -->
    <USlideover
      v-model:open="panelOpen"
      :title="returning ? `Return from ${selected?.number}` : selected?.number"
      :description="`${when(selected?.created_at)} · ${selected?.customer?.name ?? ''}`"
      :dismissible="!returning"
      :ui="{ content: 'sm:max-w-2xl', body: 'bg-default' }"
    >
      <template #body>
        <SalesSalePanel
          v-if="selected"
          :key="selected.id"
          v-model:returning="returning"
          :sale="selected"
          @changed="onChanged"
        />
      </template>
    </USlideover>
  </AppPagePanel>
</template>
