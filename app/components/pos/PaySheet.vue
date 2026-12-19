<script setup lang="ts">
import type { PaymentMethod, Sale } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ paid: [sale: Sale] }>()

const pos = usePosStore()
const api = useApi()
const { options } = useLookups()
const method = ref<PaymentMethod>('cash')
const received = ref('')
const reference = ref('')
const idempotencyKey = ref('')
const { busy: posting, error, run } = useAction()

const total = computed(() => pos.quote?.total ?? 0)
const customer = computed(() => pos.customer)
const posMethods = computed(() => options('payment-methods', row => row.is_pos))
const selected = computed(() => posMethods.value.find(row => row.code === method.value))
const behavior = computed(() => selected.value?.behavior ?? 'cash')

watch(open, (value) => {
  if (value) {
    method.value = posMethods.value.find(row => row.behavior === 'cash')?.code ?? posMethods.value[0]?.code ?? 'cash'
    received.value = ''
    reference.value = ''
    error.value = null
    idempotencyKey.value = crypto.randomUUID()
  }
})
watch(method, () => {
  received.value = ''
  reference.value = ''
  error.value = null
})

const methods = computed(() => posMethods.value.map((row) => {
  if (row.behavior === 'account') {
    return {
      ...toTile(row),
      sub: customer.value?.has_credit ? `Available ${peso(customer.value.available_credit)}` : 'Pick a business customer',
      disabled: !customer.value?.has_credit || customer.value.available_credit < total.value
    }
  }

  return { ...toTile(row), sub: row.behavior === 'cash' ? 'Keypad and change' : `Enter ${(row.reference_label ?? 'reference no.').toLowerCase()}` }
}))

const minReference = computed(() => Math.max(1, selected.value?.min_reference_length ?? 1))
const referenceLabel = computed(() => selected.value?.reference_label ?? 'Reference no.')
const cash = computed(() => Number.parseFloat(received.value) || 0)
const change = computed(() => cash.value - total.value)
const quick = computed(() => {
  const ceil = (n: number, step: number) => Math.ceil((n + 0.001) / step) * step

  return [...new Set([total.value, ceil(total.value, 100), ceil(total.value, 500), ceil(total.value, 1000)])].slice(0, 4)
})

const canComplete = computed(() => {
  switch (behavior.value) {
    case 'cash': return cash.value >= total.value
    case 'reference': return reference.value.length >= minReference.value
    case 'account': return !!customer.value?.has_credit && customer.value.available_credit >= total.value
  }

  return false
})
const completeLabel = computed(() => {
  if (canComplete.value) return `Complete sale · ${peso(total.value)}`
  if (behavior.value === 'cash') return 'Enter cash received'
  if (behavior.value === 'account') return 'Not enough credit'

  return `Enter the ${referenceLabel.value.toLowerCase()}`
})

const keypadBuffer = computed({
  get: () => behavior.value === 'cash' ? received.value : reference.value,
  set: (value: string) => {
    if (behavior.value === 'cash') {
      received.value = value
    } else {
      reference.value = value
    }
  }
})

async function complete() {
  if (!canComplete.value || !pos.customer) {
    return
  }
  const customerId = pos.customer.id
  const sale = await run(() => api.post<Sale>('/sales', {
    customer_id: customerId,
    lines: pos.payload,
    payment_method: method.value,
    amount_received: behavior.value === 'cash' ? cash.value : null,
    payment_reference: behavior.value === 'reference' ? reference.value : null,
    authorization_ids: pos.authorizations.map(auth => auth.id)
  }, { 'Idempotency-Key': idempotencyKey.value }))
  if (sale) {
    open.value = false
    emit('paid', sale)
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Payment"
    :description="`${customer?.name} · total ${peso(total)}`"
    :ui="{ content: 'max-w-4xl' }"
  >
    <template #body>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_300px] sm:gap-6">
        <div class="flex flex-col gap-4">
          <UiChipGroup
            v-model="method"
            :options="methods"
            look="tile"
            compact
            label="Payment method"
          />

          <template v-if="behavior === 'cash'">
            <div class="grid grid-cols-2 gap-3">
              <div class="rounded-2xl bg-default p-3 ring-2 ring-secondary-500 sm:p-4">
                <div class="text-sm font-semibold text-muted">
                  Cash received
                </div>
                <div class="font-display text-xl font-extrabold sm:text-3xl">
                  {{ peso(cash) }}
                </div>
              </div>
              <div
                class="rounded-2xl p-3 sm:p-4"
                :class="received && change < 0 ? 'bg-error-50 text-error-600' : 'bg-success-50 text-success'"
              >
                <div class="text-sm font-semibold">
                  {{ received && change < 0 ? 'Still short' : 'Change to give' }}
                </div>
                <div class="font-display text-xl font-extrabold sm:text-3xl">
                  {{ peso(Math.abs(received ? change : 0)) }}
                </div>
              </div>
            </div>
            <div class="flex gap-2 max-sm:-mx-1 max-sm:overflow-x-auto max-sm:p-1 max-sm:[scrollbar-width:none] max-sm:*:shrink-0 sm:flex-wrap">
              <UButton
                v-for="(amount, index) in quick"
                :key="amount"
                :label="index === 0 ? `Exact ${peso(amount)}` : peso(amount)"
                color="neutral"
                variant="outline"
                size="xl"
                @click="received = String(amount)"
              />
            </div>
          </template>

          <template v-else-if="behavior === 'reference'">
            <div class="rounded-2xl bg-default p-3 ring-2 ring-secondary-500 sm:p-4">
              <div class="text-sm font-semibold text-muted">
                {{ referenceLabel }}
              </div>
              <div class="font-display text-3xl font-extrabold tracking-widest">
                {{ reference || '—' }}
              </div>
            </div>
            <p class="text-sm text-muted">
              Type the {{ referenceLabel.toLowerCase() }} from the {{ selected?.name }} confirmation or slip (at least {{ minReference }} digits).
            </p>
          </template>

          <dl
            v-else
            class="divide-y divide-default rounded-2xl bg-default px-4 ring ring-line"
          >
            <div class="flex justify-between py-3">
              <dt class="text-muted">
                Available credit
              </dt>
              <dd class="font-semibold">
                {{ peso(customer?.available_credit) }}
              </dd>
            </div>
            <div class="flex justify-between py-3">
              <dt class="text-muted">
                This sale
              </dt>
              <dd class="font-semibold">
                {{ peso(total) }}
              </dd>
            </div>
            <div class="flex justify-between py-3">
              <dt class="text-muted">
                Credit left after
              </dt>
              <dd class="font-bold">
                {{ peso((customer?.available_credit ?? 0) - total) }}
              </dd>
            </div>
            <div class="flex justify-between py-3">
              <dt class="text-muted">
                Terms
              </dt>
              <dd class="font-semibold">
                {{ customer?.terms_label }}
              </dd>
            </div>
          </dl>

          <UAlert
            v-if="error"
            color="error"
            variant="soft"
            icon="i-lucide-circle-alert"
            :title="error.message"
          />
        </div>

        <UiTouchKeypad
          v-if="behavior !== 'account'"
          v-model="keypadBuffer"
          :allow-decimal="behavior === 'cash'"
          :decimals="2"
          :max-length="behavior === 'cash' ? 9 : 20"
        />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full gap-2">
        <UButton
          label="Back to cart"
          icon="i-lucide-arrow-left"
          :ui="{ label: 'max-sm:sr-only' }"
          color="neutral"
          variant="outline"
          size="xl"
          @click="open = false"
        />
        <UButton
          :label="completeLabel"
          color="primary"
          size="xl"
          block
          class="h-14 flex-1 text-lg"
          :disabled="!canComplete"
          :loading="posting"
          @click="complete"
        />
      </div>
    </template>
  </UModal>
</template>
