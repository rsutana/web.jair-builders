<script setup lang="ts">
import type { CustomerDetail, CustomerPayment, CustomerPaymentMethod, PaymentAllocation } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

const props = defineProps<{ customer: CustomerDetail }>()
const emit = defineEmits<{ changed: [customer: CustomerDetail] }>()

const api = useApi()
const toast = useToast()
const mode = ref<'view' | 'pay' | 'limit'>('view')
const amount = ref('')
const method = ref<CustomerPaymentMethod>('cash')
const reference = ref('')
const allocations = ref<PaymentAllocation[]>([])
const limit = ref('')
const terms = ref(30)
const busy = ref(false)
const error = ref<ApiError | null>(null)

watch(() => props.customer.id, () => {
  mode.value = 'view'
})

const tiles = computed(() => [
  { label: 'Credit limit', value: peso(props.customer.credit_limit), tone: 'default' as const },
  { label: 'Outstanding', value: peso(props.customer.balance), tone: 'default' as const },
  { label: 'Overdue', value: peso(props.customer.overdue), tone: props.customer.overdue ? 'warning' as const : 'success' as const },
  { label: 'Available', value: peso(props.customer.available_credit), tone: props.customer.available_credit < (props.customer.credit_limit ?? 0) * 0.1 ? 'error' as const : 'success' as const }
])

const { options } = useLookups()
const methodRows = computed(() => options('payment-methods', row => row.is_account_payment))
const methods = computed(() => methodRows.value.map(row => ({ value: row.code, label: row.name })))
const methodRow = computed(() => methodRows.value.find(row => row.code === method.value))
const termOptions = [7, 15, 30, 60].map(days => ({ value: days, label: `Net ${days}` }))
const value = computed(() => Number.parseFloat(amount.value) || 0)
const tooMuch = computed(() => value.value > (props.customer.balance ?? 0) + 0.001)
const limitValue = computed(() => Number.parseFloat(limit.value) || 0)

watchDebounced(value, async (next) => {
  allocations.value = []
  if (next <= 0 || tooMuch.value) {
    return
  }
  allocations.value = (await api.post<{ allocations: PaymentAllocation[] }>(`/customers/${props.customer.id}/payments`, { amount: next, preview: true })).allocations
}, { debounce: 250 })

function startPay() {
  amount.value = ''
  reference.value = ''
  method.value = 'cash'
  error.value = null
  mode.value = 'pay'
}

function startLimit() {
  limit.value = String(props.customer.credit_limit ?? 0)
  terms.value = props.customer.terms_days || 30
  error.value = null
  mode.value = 'limit'
}

async function postPayment() {
  busy.value = true
  error.value = null
  try {
    const result = await api.post<{ data: CustomerPayment, number: string, customer: CustomerDetail }>(`/customers/${props.customer.id}/payments`, {
      amount: value.value, method: method.value, reference: reference.value || null
    })
    toast.add({ title: `${result.number} posted`, description: `${result.customer.name} now owes ${peso(result.customer.balance)}.`, color: 'success', icon: 'i-lucide-check' })
    mode.value = 'view'
    emit('changed', result.customer)
  } catch (caught) {
    error.value = caught as ApiError
  } finally {
    busy.value = false
  }
}

async function saveLimit() {
  busy.value = true
  error.value = null
  try {
    const customer = await api.patch<CustomerDetail>(`/customers/${props.customer.id}/credit`, { credit_limit: limitValue.value, terms_days: limitValue.value > 0 ? terms.value : 0 })
    toast.add({ title: `Credit limit set to ${peso(customer.credit_limit)}`, description: customer.terms_label, color: 'success', icon: 'i-lucide-check' })
    mode.value = 'view'
    emit('changed', customer)
  } catch (caught) {
    error.value = caught as ApiError
  } finally {
    busy.value = false
  }
}

function print() {
  window.open(`/print/statement/${props.customer.id}`, '_blank', 'noopener,width=900,height=900')
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <p class="text-sm text-muted">
      {{ customer.type_label }} · {{ customer.terms_label }}{{ customer.tin ? ` · TIN ${customer.tin}` : '' }}<br>
      {{ [customer.contact_person, customer.phone, customer.address].filter(Boolean).join(' · ') }}
    </p>

    <template v-if="mode === 'view'">
      <div
        v-if="!customer.is_system"
        class="grid grid-cols-2 gap-2"
      >
        <UiStatTile
          v-for="tile in tiles"
          :key="tile.label"
          :label="tile.label"
          :value="tile.value"
          :tone="tile.tone"
        />
      </div>
      <div
        v-if="!customer.is_system"
        class="flex flex-wrap gap-2"
      >
        <UButton
          label="Post payment"
          icon="i-lucide-banknote"
          color="primary"
          :disabled="!customer.balance"
          @click="startPay"
        />
        <UButton
          label="Statement"
          icon="i-lucide-printer"
          color="neutral"
          variant="outline"
          @click="print"
        />
        <UButton
          label="Credit limit"
          icon="i-lucide-sliders-horizontal"
          color="secondary"
          variant="outline"
          @click="startLimit"
        />
      </div>

      <section class="flex flex-col gap-2">
        <h3 class="font-display text-lg font-bold">
          Charge invoices
        </h3>
        <UEmpty
          v-if="!customer.invoices.length"
          icon="i-lucide-receipt"
          :title="customer.is_system ? 'Walk-in sales are paid at the counter.' : customer.has_credit ? 'Nothing owed. All charge invoices are paid.' : 'This customer pays at the counter.'"
          :description="!customer.is_system && !customer.has_credit ? 'Set a credit limit to allow charge sales.' : undefined"
        />
        <ul class="flex flex-col gap-2">
          <li
            v-for="invoice in customer.invoices"
            :key="invoice.id"
            class="flex items-center gap-3 rounded-xl bg-default p-3 ring ring-line"
          >
            <div class="flex min-w-0 flex-1 flex-col">
              <span class="font-semibold">{{ invoice.number }}</span>
              <span class="text-sm text-muted">Charged {{ shortDate(invoice.date) }} · due {{ shortDate(invoice.due_date) }} · {{ peso(invoice.total) }}</span>
            </div>
            <span class="font-bold">{{ invoice.balance_due ? peso(invoice.balance_due) : '—' }}</span>
            <UBadge
              :label="!invoice.balance_due ? 'Paid' : invoice.days_late ? `${invoice.days_late} days late` : `Due ${shortDate(invoice.due_date)}`"
              :color="!invoice.balance_due ? 'success' : invoice.days_late ? 'warning' : 'info'"
              variant="soft"
            />
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-2">
        <h3 class="font-display text-lg font-bold">
          Recent activity
        </h3>
        <ul class="flex flex-col gap-1.5 text-sm">
          <li
            v-for="(item, index) in customer.activity"
            :key="index"
            class="flex justify-between gap-3"
          >
            <span><span class="text-muted">{{ when(item.at) }}</span> · {{ item.what }}</span>
            <span
              class="font-semibold"
              :class="item.amount < 0 ? 'text-success' : ''"
            >{{ peso(item.amount) }}</span>
          </li>
        </ul>
      </section>
    </template>

    <template v-else-if="mode === 'pay'">
      <UFormField
        label="Amount received"
        :error="tooMuch ? 'Amount is too high.' : error?.field('amount')"
      >
        <UInput
          v-model="amount"
          inputmode="decimal"
          size="xl"
          class="w-full"
          autofocus
        >
          <template #leading>
            ₱
          </template>
        </UInput>
      </UFormField>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="customer.overdue"
          :label="`Overdue only · ${peso(customer.overdue)}`"
          color="neutral"
          variant="outline"
          @click="amount = String(customer.overdue)"
        />
        <UButton
          :label="`Full balance · ${peso(customer.balance)}`"
          color="neutral"
          variant="outline"
          @click="amount = String(customer.balance)"
        />
      </div>
      <UiChipGroup
        v-model="method"
        :options="methods"
        look="tile"
        label="Payment method"
      />
      <UFormField
        v-if="methodRow?.behavior === 'reference'"
        :label="methodRow.reference_label ?? 'Reference no.'"
      >
        <UInput
          v-model="reference"
          class="w-full"
        />
      </UFormField>
      <div
        v-if="allocations.length"
        class="rounded-2xl bg-sand p-3"
      >
        <div class="mb-1 text-sm font-semibold text-muted">
          Applied oldest invoice first
        </div>
        <ul class="flex flex-col gap-1 text-[15px]">
          <li
            v-for="row in allocations"
            :key="row.sale_number"
            class="flex justify-between"
          >
            <span>{{ row.sale_number }}</span>
            <span><strong>{{ peso(row.applied) }}</strong> · {{ row.applied <= 0 ? 'unchanged' : row.remaining <= 0 ? 'paid in full' : `${peso(row.remaining)} left` }}</span>
          </li>
        </ul>
      </div>
      <UAlert
        v-if="error"
        color="error"
        variant="soft"
        :title="error.message"
      />
      <div class="flex justify-end gap-2">
        <UButton
          label="Back"
          color="neutral"
          variant="outline"
          @click="mode = 'view'"
        />
        <UButton
          :label="value > 0 && !tooMuch ? `Post payment · ${peso(value)}` : tooMuch ? 'Amount is too high' : 'Enter an amount'"
          color="primary"
          :disabled="value <= 0 || tooMuch"
          :loading="busy"
          @click="postPayment"
        />
      </div>
    </template>

    <template v-else>
      <UFormField
        label="Credit limit"
        help="0 makes this customer cash only."
        :error="error?.field('credit_limit')"
      >
        <UInput
          v-model="limit"
          inputmode="decimal"
          size="xl"
          class="w-full"
        >
          <template #leading>
            ₱
          </template>
        </UInput>
      </UFormField>
      <div class="flex flex-col gap-2">
        <span class="text-[15px] font-semibold">Terms</span>
        <UiChipGroup
          v-model="terms"
          :options="termOptions"
          label="Payment terms"
        />
      </div>
      <p
        class="text-sm"
        :class="limitValue < (customer.balance ?? 0) ? 'text-error' : 'text-muted'"
      >
        {{ limitValue < (customer.balance ?? 0)
          ? `Below the current balance of ${peso(customer.balance)}: new charge sales will be blocked until they pay.`
          : `Charge sales at the POS are allowed up to ${peso(limitValue - (customer.balance ?? 0))} more.` }}
      </p>
      <div class="flex justify-end gap-2">
        <UButton
          label="Back"
          color="neutral"
          variant="outline"
          @click="mode = 'view'"
        />
        <UButton
          label="Save limit"
          color="primary"
          :loading="busy"
          @click="saveLimit"
        />
      </div>
    </template>
  </div>
</template>
