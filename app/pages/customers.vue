<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui'
import type { Customer, CustomerDetail, CustomerListMeta, CustomerStatus } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

definePageMeta({ permission: 'manage-customers' })

type Filter = 'all' | 'credit' | 'overdue' | 'nocredit'

const api = useApi()
const toast = useToast()
const search = ref('')
const debounced = refDebounced(search, 250)
const filter = ref<Filter>('all')
const selected = ref<CustomerDetail | null>(null)
const panel = ref<'detail' | 'add' | null>(null)
const { options: lookupOptions } = useLookups()
const customerTypes = computed(() => lookupOptions('customer-types', row => row.code !== 'system').map(row => ({ value: row.code, label: row.name })))
const form = reactive({ type: 'business', name: '', phone: '', tin: '', contact_person: '', address: '' })
const formError = ref<ApiError | null>(null)

const { data, status, refresh } = await useAsyncData('customers', () => api.get<{ data: Customer[], meta: CustomerListMeta }>('/customers', {
  search: debounced.value || undefined,
  filter: filter.value
}), { watch: [debounced, filter] })

const STATUS: Record<CustomerStatus, { label: string, color: 'success' | 'warning' | 'error' | 'neutral' | 'info' }> = {
  system: { label: 'System', color: 'info' },
  on_hold: { label: 'On hold', color: 'error' },
  overdue: { label: 'Overdue', color: 'warning' },
  good_standing: { label: 'Good standing', color: 'success' },
  no_credit: { label: 'No credit', color: 'neutral' }
}

const filters = computed(() => [
  { value: 'all' as const, label: 'All', count: data.value?.meta.counts.all },
  { value: 'credit' as const, label: 'Charge accounts', count: data.value?.meta.counts.credit },
  { value: 'overdue' as const, label: 'Overdue', count: data.value?.meta.counts.overdue },
  { value: 'nocredit' as const, label: 'No credit', count: data.value?.meta.counts.nocredit }
])

const columns: TableColumn<Customer>[] = [
  { accessorKey: 'name', header: 'Customer' },
  { accessorKey: 'phone', header: 'Phone' },
  { accessorKey: 'terms_label', header: 'Terms' },
  { accessorKey: 'balance', header: () => h('span', { class: 'block text-right' }, 'Balance') },
  { accessorKey: 'available_credit', header: () => h('span', { class: 'block text-right' }, 'Can still charge') },
  { accessorKey: 'status', header: 'Status' }
]

async function open(_event: Event, row: TableRow<Customer>) {
  panel.value = 'detail'
  selected.value = await api.get<CustomerDetail>(`/customers/${row.original.id}`)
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
  formError.value = null
  try {
    const created = await api.post<Customer>('/customers', form)
    toast.add({ title: `${created.name} added`, description: 'Set a credit limit if they will charge purchases.', color: 'success', icon: 'i-lucide-check' })
    selected.value = await api.get<CustomerDetail>(`/customers/${created.id}`)
    panel.value = 'detail'
    refresh()
  } catch (caught) {
    formError.value = caught as ApiError
  }
}

const open_ = computed({
  get: () => panel.value !== null,
  set: (value) => {
    if (!value) {
      panel.value = null
    }
  }
})
const totals = computed(() => data.value?.meta.totals)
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
    <template #toolbar>
      <div class="flex w-full flex-wrap items-center gap-3 py-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Name or phone"
          class="w-full max-w-xs"
          aria-label="Search customers"
        />
        <UiChipGroup
          v-model="filter"
          :options="filters"
          label="Filter customers"
        />
      </div>
    </template>

    <div class="grid gap-3 sm:grid-cols-3">
      <UiStatTile
        label="Owed by customers"
        :value="peso(totals?.owed)"
        :sub="`${totals?.accounts_with_balance ?? 0} accounts with a balance`"
      />
      <UiStatTile
        label="Overdue"
        :value="peso(totals?.overdue)"
        sub="Past the due date on the invoice"
        :tone="totals?.overdue ? 'warning' : 'success'"
      />
      <UiStatTile
        label="Collected this month"
        :value="peso(totals?.collected_this_month)"
        sub="Payments on charge accounts"
        tone="success"
      />
    </div>

    <div class="overflow-hidden rounded-2xl bg-default ring ring-line">
      <UTable
        :data="data?.data ?? []"
        :columns="columns"
        :loading="status === 'pending'"
        :ui="{ td: 'py-3 text-[15px]' }"
        @select="open"
      >
        <template #name-cell="{ row }">
          <div class="flex flex-col">
            <span class="font-semibold text-highlighted">{{ row.original.name }}</span>
            <span class="text-sm text-muted">{{ row.original.type_label }}</span>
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
            variant="soft"
          />
        </template>
      </UTable>
    </div>

    <USlideover
      v-model:open="open_"
      :title="panel === 'add' ? 'Add customer' : selected?.name"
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
      </template>
    </USlideover>
  </AppPagePanel>
</template>
