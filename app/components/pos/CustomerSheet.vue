<script setup lang="ts">
import type { Customer, Paginated } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ pick: [customer: Customer] }>()

const api = useApi()
const pos = usePosStore()
const toast = useToast()
const search = ref('')
const debounced = refDebounced(search, 250)
const customers = ref<Customer[]>([])
const loading = ref(false)
const adding = ref(false)
const form = reactive({ name: '', phone: '', type: 'individual' })
const error = ref<ApiError | null>(null)

async function load() {
  loading.value = true
  try {
    customers.value = (await api.get<Paginated<Customer>>('/customers', { search: debounced.value || undefined, per_page: 50 })).data
  } finally {
    loading.value = false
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

const { options } = useLookups()
const types = computed(() => options('customer-types', row => row.code !== 'system').map(row => ({ value: row.code, label: row.name })))

function pick(customer: Customer) {
  emit('pick', customer)
  open.value = false
}

async function add() {
  error.value = null
  try {
    const customer = await api.post<Customer>('/customers', { ...form, phone: form.phone || null })
    toast.add({ title: `${customer.name} added`, description: 'Only the Owner can set a credit limit.', color: 'success', icon: 'i-lucide-check' })
    pick(customer)
  } catch (caught) {
    error.value = caught as ApiError
  }
}

function statusColor(customer: Customer): 'success' | 'warning' | 'error' | 'neutral' {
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
              class="flex min-h-16 w-full items-center gap-3 rounded-xl border-2 px-4 py-2 text-left"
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
