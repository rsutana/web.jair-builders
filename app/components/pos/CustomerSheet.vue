<script setup lang="ts">
import type { Customer, CustomerRow, Paginated } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ pick: [customer: CustomerRow] }>()

const api = useApi()
const pos = usePosStore()
const toast = useToast()
const search = ref('')
const debounced = refDebounced(search, 250)
const customers = ref<CustomerRow[]>([])
const adding = ref(false)
const form = reactive({ name: '', phone: '', type: 'individual' })
const { busy: loading, run: runLoad } = useAction()
const { error, run } = useAction()

async function load() {
  const page = await runLoad(() => api.get<Paginated<CustomerRow>>('/customers', { search: debounced.value || undefined, per_page: 50 }))
  if (page) {
    customers.value = page.data
  }
}

watch(open, (value) => {
  if (value) {
    search.value = ''
    adding.value = false
    load()
  }
})
watch(debounced, load)

const { tiles } = useLookups()
const types = computed(() => tiles('customer-types', row => row.code !== 'system'))

function pick(customer: CustomerRow) {
  emit('pick', customer)
  open.value = false
}

async function add() {
  const customer = await run(() => api.post<Customer>('/customers', { ...form, phone: form.phone || null }))
  if (customer) {
    toast.add({ title: `${customer.name} added`, description: 'Only the Owner can set a credit limit.', color: 'success', icon: 'i-lucide-check' })
    pick(customer)
  }
}

function statusColor(customer: CustomerRow): 'success' | 'warning' | 'error' | 'neutral' {
  return customer.status === 'on_hold' ? 'error' : customer.status === 'overdue' ? 'warning' : customer.has_credit ? 'success' : 'neutral'
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Customer"
    description="Charge sales need a customer with a credit limit."
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #body>
      <form
        v-if="adding"
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="add"
      >
        <UiChipGroup
          v-model="form.type"
          :options="types"
          look="tile"
          label="Customer type"
        />
        <UFormField
          label="Name"
          required
          :error="error?.field('name')"
        >
          <UInput
            v-model="form.name"
            size="xl"
            class="w-full"
            autofocus
          />
        </UFormField>
        <UFormField
          label="Phone"
          hint="optional"
        >
          <UInput
            v-model="form.phone"
            size="xl"
            inputmode="tel"
            class="w-full"
          />
        </UFormField>
        <div class="flex justify-end gap-2">
          <UButton
            label="Back"
            color="neutral"
            variant="outline"
            size="xl"
            @click="adding = false"
          />
          <UButton
            type="submit"
            label="Add and use"
            color="primary"
            size="xl"
          />
        </div>
      </form>
      <div
        v-else
        class="flex flex-col gap-3"
      >
        <div class="flex gap-2">
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Name or phone"
            size="xl"
            class="flex-1"
            :loading="loading"
            aria-label="Search customers"
          />
          <UButton
            label="Quick add"
            icon="i-lucide-user-plus"
            color="secondary"
            variant="outline"
            size="xl"
            @click="adding = true"
          />
        </div>
        <ul class="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
          <li
            v-for="customer in customers"
            :key="customer.id"
          >
            <button
              type="button"
              class="flex min-h-16 w-full gap-x-3 gap-y-1.5 rounded-xl border-2 px-4 py-2 text-left max-sm:flex-col max-sm:items-start sm:items-center"
              :class="pos.customer?.id === customer.id ? 'border-secondary-500 bg-secondary-100' : 'border-line bg-default hover:bg-sand'"
              :aria-pressed="pos.customer?.id === customer.id"
              @click="pick(customer)"
            >
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="font-semibold">{{ customer.name }}</span>
                <span class="text-sm text-muted">{{ customer.type_label }} · {{ customer.terms_label }}{{ customer.phone ? ` · ${customer.phone}` : '' }}</span>
              </span>
              <UBadge
                :color="statusColor(customer)"
                variant="soft"
                size="lg"
                :label="customer.has_credit ? `Can charge ${peso(customer.available_credit)}` : customer.is_system ? 'Cash, e-wallet or card' : 'No credit'"
              />
            </button>
          </li>
        </ul>
      </div>
    </template>
  </UModal>
</template>
