<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { Paginated, StockTransfer, StockTransferRow } from '~/types/api'

definePageMeta({
  permission: 'transfer-stock',
  // Clerks come from the POS and have no other back-office page: they keep its header instead of the sidebar.
  middleware: () => {
    if (!useHasBackOffice()) {
      setPageLayout('counter')
    }
  }
})

const api = useApi()
const route = useRoute()
const { find } = useLookups()
const { storeId } = useStores()
const hasBackOffice = useHasBackOffice()
const search = ref('')
const debounced = refDebounced(search, 250)
const page = ref(1)
const creating = ref(false)
const { row: opened, record: selected, isOpen: panelOpen, open: openRecord, set: show } = useRecordPanel<StockTransferRow, StockTransfer>(id => `/transfers/${id}`)
const counting = ref(false)

const VIEWS = [
  { value: 'incoming' as const, label: 'Incoming', icon: 'i-lucide-package-open', empty: 'Nothing on the way here', hint: 'Goods another store sends show here to be counted.' },
  { value: 'sent' as const, label: 'Sent', icon: 'i-lucide-truck', empty: 'Nothing on the way out', hint: 'Goods sent from here stay until the other store counts them.' },
  { value: 'done' as const, label: 'Done', icon: 'i-lucide-circle-check', empty: 'No finished transfers yet', hint: 'Received and cancelled transfers show here.' }
]
/** In the URL (`?filter=sent`); nothing or an unknown one is Incoming. */
const view = computed(() => VIEWS.find(({ value }) => value === route.query.filter) ?? VIEWS[0]!)

watch([view, debounced, storeId], () => {
  page.value = 1
})

const { data: list, status, refresh } = useAsyncData('transfers', () => api.get<Paginated<StockTransferRow> & { meta: { counts: { incoming: number, sent: number } } }>('/transfers', {
  filter: view.value.value,
  search: debounced.value.trim() || undefined,
  page: page.value,
  per_page: 50
}), { watch: [view, debounced, page] })

const views = computed(() => VIEWS.map(({ value, label, icon }) => ({ value, label, icon, count: value === 'done' ? undefined : list.value?.meta.counts[value] })))

const columns: TableColumn<StockTransferRow>[] = [
  { accessorKey: 'number', header: 'Transfer', meta: mainColumn },
  { accessorKey: 'from_store', header: 'From', meta: hideBelow.md },
  { accessorKey: 'to_store', header: 'To', meta: hideBelow.md },
  { accessorKey: 'line_count', header: () => h('span', { class: 'block text-right' }, 'Items') },
  { accessorKey: 'created_at', header: 'Sent', meta: hideBelow.xl },
  { accessorKey: 'status', header: 'Status', meta: hideBelow.md },
  openColumn()
]

function open(_event: Event, row: TableRow<StockTransferRow>) {
  counting.value = false
  openRecord(row.original)
}

function onSent() {
  creating.value = false
  loadNavBadges()
  // Show what was just sent.
  if (view.value.value === 'sent') {
    refresh()
  } else {
    navigateTo({ query: { filter: 'sent' } })
  }
}

function onChanged(transfer: StockTransfer) {
  show(transfer)
  loadNavBadges()
  refresh()
}
</script>

<template>
  <AppPagePanel
    title="Transfers"
    description="Goods sent leave the stock at once and arrive when the other store counts them."
    :is-counter="!hasBackOffice"
  >
    <template #actions>
      <UButton
        label="New transfer"
        icon="i-lucide-plus"
        color="primary"
        @click="creating = true"
      />
    </template>

    <div class="flex min-w-0 flex-col gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Find by number or product"
          class="w-full sm:max-w-xs"
          aria-label="Find a transfer"
        />
        <UiChipGroup
          :model-value="view.value"
          :options="views"
          label="Transfers shown"
          scroll
          @update:model-value="value => navigateTo({ query: value === 'incoming' ? {} : { filter: value } })"
        />
      </div>

      <!-- Replaces the table: inside it the box would sit in another box. -->
      <UiLoadError
        v-if="status === 'error'"
        title="Transfers could not be loaded"
        @retry="refresh()"
      />
      <UEmpty
        v-else-if="list && !list.data.length && status !== 'pending'"
        :icon="view.icon"
        :title="debounced.trim() ? 'No transfers match' : view.empty"
        :description="debounced.trim() ? 'Try another number or product.' : view.hint"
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
              <span class="text-sm whitespace-normal text-muted md:hidden">{{ row.original.from_store.name }} → {{ row.original.to_store.name }}</span>
              <span class="text-sm whitespace-normal text-muted xl:hidden">{{ when(row.original.created_at) }} · {{ row.original.sent_by }}</span>
              <span class="text-sm md:hidden">{{ row.original.has_missing ? 'Missing units' : row.original.status_label }}</span>
            </div>
          </template>
          <template #from_store-cell="{ row }">
            <span class="whitespace-normal">{{ row.original.from_store.name }}</span>
          </template>
          <template #to_store-cell="{ row }">
            <span class="whitespace-normal">{{ row.original.to_store.name }}</span>
          </template>
          <template #line_count-cell="{ row }">
            <span class="block text-right">{{ row.original.line_count }}</span>
          </template>
          <template #created_at-cell="{ row }">
            <span class="block">{{ when(row.original.created_at) }}</span>
            <span class="block text-sm text-muted">{{ row.original.sent_by }}</span>
          </template>
          <template #status-cell="{ row }">
            <UBadge
              :label="row.original.has_missing ? 'Missing units' : row.original.status_label"
              :color="row.original.has_missing ? 'warning' : find('transfer-statuses', row.original.status)?.tone ?? 'neutral'"
              :icon="find('transfer-statuses', row.original.status)?.icon ?? undefined"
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

    <!-- Neither closes on a stray tap outside while something is typed in. -->
    <USlideover
      v-model:open="creating"
      title="New transfer"
      description="The goods leave the sending store’s stock when you press Send."
      :dismissible="false"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-concrete' }"
    >
      <template #body>
        <TransfersTransferForm
          @sent="onSent"
          @cancel="creating = false"
        />
      </template>
    </USlideover>

    <USlideover
      v-model:open="panelOpen"
      :title="counting ? `Receive ${opened?.number ?? ''}` : opened?.number"
      :description="counting ? `From ${opened?.from_store.name ?? ''}` : undefined"
      :dismissible="!counting"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-default' }"
    >
      <template #body>
        <TransfersTransferPanel
          v-if="selected"
          :key="selected.id"
          v-model:counting="counting"
          :transfer="selected"
          @changed="onChanged"
        />
        <UiPanelSkeleton
          v-else
          look="detail"
        />
      </template>
    </USlideover>
  </AppPagePanel>
</template>
