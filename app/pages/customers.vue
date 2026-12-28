<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { Customer, CustomerDetail, CustomerListMeta, CustomerStatus } from '~/types/api'

definePageMeta({ permission: 'manage-customers' })

type Filter = 'all' | 'credit' | 'overdue' | 'nocredit'

const api = useApi()
const toast = useToast()
const search = ref('')
const debounced = refDebounced(search, 250)
const filter = ref<Filter>('all')
const selected = ref<CustomerDetail | null>(null)
/** The customer whose panel is open; `selected` follows with invoices and activity. */
const opened = ref<Customer | null>(null)
const panel = ref<'detail' | 'add' | null>(null)
const { tiles: lookupTiles } = useLookups()
const customerTypes = computed(() => lookupTiles('customer-types', row => row.code !== 'system'))
const form = reactive({ type: 'business', name: '', phone: '', tin: '', contact_person: '', address: '' })
const { error: formError, run } = useAction()
const panelOpen = useOpenWhile(panel)

const { data, status, refresh } = useAsyncData('customers', () => api.get<{ data: Customer[], meta: CustomerListMeta }>('/customers', {
  search: debounced.value || undefined,
  filter: filter.value
}), { watch: [debounced, filter] })

const STATUS = {
  system: { label: 'System', color: 'info', icon: 'i-lucide-settings-2' },
  on_hold: { label: 'On hold', color: 'error', icon: 'i-lucide-circle-pause' },
  overdue: { label: 'Overdue', color: 'warning', icon: 'i-lucide-calendar-clock' },
  good_standing: { label: 'Good standing', color: 'success', icon: 'i-lucide-circle-check' },
  no_credit: { label: 'No credit', color: 'neutral', icon: 'i-lucide-circle-minus' }
} as const satisfies Record<CustomerStatus, { label: string, color: 'success' | 'warning' | 'error' | 'neutral' | 'info', icon: string }>

// Overdue and No credit use the icon and color of their status badge in the table.
const filters = computed(() => [
  { value: 'all' as const, label: 'All', icon: 'i-lucide-users', count: data.value?.meta.counts.all },
  { value: 'credit' as const, label: 'Charge accounts', icon: 'i-lucide-notebook-pen', count: data.value?.meta.counts.credit },
  { value: 'overdue' as const, label: 'Overdue', icon: STATUS.overdue.icon, tone: STATUS.overdue.color, count: data.value?.meta.counts.overdue },
  { value: 'nocredit' as const, label: 'No credit', icon: STATUS.no_credit.icon, tone: STATUS.no_credit.color, count: data.value?.meta.counts.nocredit }
])

const columns: TableColumn<Customer>[] = [
  { accessorKey: 'name', header: 'Customer', meta: mainColumn },
  { accessorKey: 'phone', header: 'Phone', meta: hideBelow.xl },
  { accessorKey: 'terms_label', header: 'Terms', meta: hideBelow.md },
  { accessorKey: 'balance', header: () => h('span', { class: 'block text-right' }, 'Balance') },
  { accessorKey: 'available_credit', header: () => h('span', { class: 'block text-right' }, 'Can still charge'), meta: hideBelow.md },
  { accessorKey: 'status', header: 'Status', meta: hideBelow.md },
  openColumn()
]

/** Opens at once with the name; the rest follows. */
async function open(_event: Event, row: TableRow<Customer>) {
  const { id } = row.original
  opened.value = row.original
  selected.value = null
  panel.value = 'detail'

  const customer = await run(() => api.get<CustomerDetail>(`/customers/${id}`))
  if (opened.value?.id !== id) {
    return
  }
  if (customer) {
    selected.value = customer
  } else if (panel.value === 'detail') {
    panel.value = null
  }
}

function onChanged(customer: CustomerDetail) {
  selected.value = customer
  refresh()
}

function startAdd() {
  Object.assign(form, { type: 'business', name: '', phone: '', tin: '', contact_person: '', address: '' })
  formError.value = null
  panel.value = 'add'
}

async function add() {
  await run(async () => {
    const created = await api.post<Customer>('/customers', form)
    toast.add({ title: `${created.name} added`, description: 'Set a credit limit if they will charge purchases.', color: 'success', icon: 'i-lucide-check' })
    selected.value = await api.get<CustomerDetail>(`/customers/${created.id}`)
    opened.value = selected.value
    panel.value = 'detail'
    refresh()
  })
}
const totals = computed(() => data.value?.meta.totals)
const isFirstLoad = computed(() => status.value === 'pending' && !data.value)
</script>

<template>
  <AppPagePanel title="Customers">
    <template #actions>
      <UButton
        label="Add customer"
        icon="i-lucide-user-plus"
        color="secondary"
        @click="startAdd"
      />
    </template>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <UiStatTile
        label="Owed by customers"
        icon="i-lucide-wallet"
        :value="peso(totals?.owed)"
        :sub="`${totals?.accounts_with_balance ?? 0} accounts with a balance`"
        :loading="isFirstLoad"
        class="max-sm:col-span-2"
      />
      <UiStatTile
        label="Overdue"
        icon="i-lucide-calendar-clock"
        :value="peso(totals?.overdue)"
        sub="Past the due date on the invoice"
        :loading="isFirstLoad"
        :tone="totals?.overdue ? 'warning' : 'success'"
      />
      <UiStatTile
        label="Collected this month"
        icon="i-lucide-hand-coins"
        :value="peso(totals?.collected_this_month)"
        sub="Payments on charge accounts"
        :loading="isFirstLoad"
        tone="success"
      />
    </div>

    <div class="flex min-w-0 flex-col gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Name or phone"
          class="w-full sm:max-w-xs"
          aria-label="Search customers"
        />
        <UiChipGroup
          v-model="filter"
          :options="filters"
          label="Filter customers"
          scroll
        />
      </div>

      <UiLoadError
        v-if="status === 'error'"
        title="Customers could not be loaded"
        @retry="refresh()"
      />
      <div
        v-else
        class="overflow-hidden rounded-2xl bg-default ring ring-line"
      >
        <UTable
          :data="data?.data ?? []"
          :columns="columns"
          :loading="status === 'pending'"
          :ui="{ td: 'py-3 text-[15px] max-sm:px-3', th: 'max-sm:px-3' }"
          @select="open"
        >
          <template #body-top>
            <UiTableSkeleton
              v-if="status === 'pending' && !data?.data.length"
              :columns="columns"
              cell="px-4 max-sm:px-3"
            />
          </template>
          <template #name-cell="{ row }">
            <div class="flex flex-col">
              <span class="font-semibold whitespace-normal text-highlighted">{{ row.original.name }}</span>
              <span class="text-sm whitespace-normal text-muted">{{ row.original.type_label }}<span
                v-if="row.original.phone"
                class="xl:hidden"
              > · {{ row.original.phone }}</span></span>
              <UBadge
                :label="STATUS[row.original.status].label"
                :color="STATUS[row.original.status].color"
                :icon="STATUS[row.original.status].icon"
                variant="soft"
                class="mt-1.5 self-start md:hidden"
              />
            </div>
          </template>
          <template #phone-cell="{ row }">
            {{ row.original.phone ?? '—' }}
          </template>
          <template #balance-cell="{ row }">
            <span class="block text-right font-semibold">{{ row.original.balance ? peso(row.original.balance) : '—' }}</span>
          </template>
          <template #available_credit-cell="{ row }">
            <span class="block text-right">{{ row.original.has_credit ? peso(row.original.available_credit) : '—' }}</span>
          </template>
          <template #status-cell="{ row }">
            <UBadge
              :label="STATUS[row.original.status].label"
              :color="STATUS[row.original.status].color"
              :icon="STATUS[row.original.status].icon"
              variant="soft"
            />
          </template>
        </UTable>
      </div>
    </div>

    <USlideover
      v-model:open="panelOpen"
      :title="panel === 'add' ? 'Add customer' : (selected ?? opened)?.name"
      :ui="{ content: 'max-w-xl', body: 'bg-concrete' }"
    >
      <template #body>
        <form
          v-if="panel === 'add'"
          class="flex flex-col gap-4"
          novalidate
          @submit.prevent="add"
        >
          <UiChipGroup
            v-model="form.type"
            :options="customerTypes"
            look="tile"
            label="Customer type"
          />
          <UFormField
            label="Name"
            required
            :error="formError?.field('name')"
          >
            <UInput
              v-model="form.name"
              class="w-full"
              autofocus
            />
          </UFormField>
          <div class="grid grid-cols-2 gap-3">
            <UFormField label="Phone">
              <UInput
                v-model="form.phone"
                class="w-full"
              />
            </UFormField>
            <UFormField label="TIN">
              <UInput
                v-model="form.tin"
                class="w-full"
              />
            </UFormField>
          </div>
          <UFormField label="Contact person">
            <UInput
              v-model="form.contact_person"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Address">
            <UInput
              v-model="form.address"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              @click="panel = null"
            />
            <UButton
              type="submit"
              label="Add customer"
              color="primary"
            />
          </div>
        </form>
        <CustomersCustomerPanel
          v-else-if="selected"
          :customer="selected"
          @changed="onChanged"
        />
        <div
          v-else
          class="flex flex-col gap-5"
        >
          <div
            v-if="!opened?.is_system"
            class="grid grid-cols-2 gap-2"
          >
            <UiStatTile
              v-for="label in ['Credit limit', 'Outstanding', 'Overdue', 'Available']"
              :key="label"
              :label="label"
              value=""
              loading
            />
          </div>
          <UiListSkeleton />
        </div>
      </template>
    </USlideover>
  </AppPagePanel>
</template>
