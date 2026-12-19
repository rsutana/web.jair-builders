<script setup lang="ts">
import type { OwnerAuthorization, RefundMethod, ReturnPreview, Sale, SaleReturn } from '~/types/api'

const props = defineProps<{ sale: Sale }>()
const emit = defineEmits<{ done: [sale: Sale, saleReturn: SaleReturn, number: string], cancel: [] }>()

const api = useApi()
const auth = useAuthStore()
const quantities = reactive<Record<number, { good: number, damaged: number }>>({})
const reason = ref<string | null>(null)
const { options, find, tiles } = useLookups()
const isChargeSale = computed(() => find('payment-methods', props.sale.payment_method)?.behavior === 'account')
const methods = computed(() => tiles('refund-methods', row => row.behavior !== 'credit' || isChargeSale.value))
const method = ref<RefundMethod>(options('refund-methods', row => row.behavior === (isChargeSale.value ? 'credit' : 'cash'))[0]?.code ?? 'cash')
const preview = ref<ReturnPreview | null>(null)
const pinOpen = ref(false)
const check = useAction()
const { busy: posting, error: postError, run } = useAction()
const error = computed(() => postError.value ?? check.error.value)

const returnable = computed(() => (props.sale.lines ?? []).filter(line => line.qty_returnable > 0))
for (const line of returnable.value) {
  quantities[line.id] = { good: 0, damaged: 0 }
}

const reasons = [
  { value: 'Over-ordered', label: 'Over-ordered', sub: 'Bought more than needed', icon: 'i-lucide-package-plus', tone: 'secondary' as const },
  { value: 'Wrong item', label: 'Wrong item', sub: 'Not the size or kind they wanted', icon: 'i-lucide-shuffle', tone: 'warning' as const },
  { value: 'Defective', label: 'Defective', sub: 'Doesn’t work out of the box', icon: 'i-lucide-wrench', tone: 'error' as const },
  { value: 'Damaged on handling', label: 'Damaged on handling', sub: 'Broke on the way or in the store', icon: 'i-lucide-package-x', tone: 'error' as const }
]

const lines = computed(() => Object.entries(quantities)
  .filter(([, q]) => q.good + q.damaged > 0)
  .map(([id, q]) => ({ sale_line_id: Number(id), qty_good: q.good, qty_damaged: q.damaged })))
const count = computed(() => lines.value.reduce((sum, line) => sum + line.qty_good + line.qty_damaged, 0))

function step(lineId: number, field: 'good' | 'damaged', delta: number, max: number, isDecimal: boolean) {
  const row = quantities[lineId]
  if (!row) return
  const other = field === 'good' ? row.damaged : row.good
  const increment = isDecimal ? 0.5 : 1
  row[field] = Math.max(0, Math.min(max - other, Math.round((row[field] + delta * increment) * 1000) / 1000))
}

watchDebounced([lines, reason], async () => {
  postError.value = null
  check.error.value = null
  if (!lines.value.length || !reason.value) {
    preview.value = null

    return
  }
  preview.value = await check.run(() => api.post<ReturnPreview>(`/sales/${props.sale.id}/returns`, { reason: reason.value, refund_method: method.value, lines: lines.value, preview: true })) ?? null
}, { debounce: 250, deep: true })

const canRefund = computed(() => !!preview.value && !!reason.value && count.value > 0)
const label = computed(() => {
  if (!count.value) return 'Pick items to return'
  if (!reason.value) return 'Pick a reason'
  if (!preview.value) return 'Checking…'

  return preview.value.needs_pin ? 'Refund · needs Owner PIN' : `Refund ${peso(preview.value.refund_total)}`
})

function submit() {
  if (preview.value?.needs_pin) {
    pinOpen.value = true

    return
  }
  post([])
}

async function post(granted: OwnerAuthorization[]) {
  const result = await run(() => api.post<{ data: SaleReturn, number: string, sale: Sale }>(`/sales/${props.sale.id}/returns`, {
    reason: reason.value,
    refund_method: method.value,
    lines: lines.value,
    authorization_ids: granted.map(a => a.id)
  }))
  if (result) {
    emit('done', result.sale, result.data, result.number)
  }
}
</script>

<template>
  <div class="@container flex flex-col gap-4">
    <ul class="flex flex-col gap-2">
      <li
        v-for="line in returnable"
        :key="line.id"
        class="flex flex-wrap items-center gap-3 rounded-xl bg-default p-3 ring ring-line"
      >
        <div class="flex min-w-0 flex-1 basis-full flex-col @3xl:basis-0">
          <span class="font-semibold">{{ line.name }}</span>
          <span class="text-sm text-muted">Up to {{ qty(line.qty_returnable, line.unit) }} · paid {{ peso(line.line_total / line.qty) }} each before VAT</span>
        </div>
        <div
          v-for="field in (['good', 'damaged'] as const)"
          :key="field"
          class="flex items-center gap-1.5 max-sm:w-full"
        >
          <span
            class="text-sm font-semibold max-sm:flex-1 sm:w-18 @3xl:text-right"
            :class="field === 'damaged' ? 'text-error' : 'text-success'"
          >{{ field === 'good' ? 'Good' : 'Damaged' }}</span>
          <UButton
            icon="i-lucide-minus"
            :aria-label="`One less ${field} ${line.name}`"
            color="neutral"
            variant="outline"
            square
            class="size-12 justify-center"
            @click="step(line.id, field, -1, line.qty_returnable, line.is_decimal_qty)"
          />
          <span class="w-10 text-center font-display text-xl font-bold">{{ qtyNumber(quantities[line.id]?.[field]) }}</span>
          <UButton
            icon="i-lucide-plus"
            :aria-label="`One more ${field} ${line.name}`"
            color="neutral"
            variant="outline"
            square
            class="size-12 justify-center"
            @click="step(line.id, field, 1, line.qty_returnable, line.is_decimal_qty)"
          />
        </div>
      </li>
    </ul>
    <p class="text-sm text-muted">
      Good items go back to sellable stock. Damaged items go to Damaged and wait for the Owner’s review.
    </p>
    <div class="grid gap-4 @2xl:grid-cols-2">
      <div class="flex flex-col gap-2">
        <span class="text-[15px] font-semibold">Reason</span>
        <UiChipGroup
          v-model="reason"
          :options="reasons"
          look="tile"
          label="Return reason"
        />
      </div>
      <div class="flex flex-col gap-2">
        <span class="text-[15px] font-semibold">Refund as</span>
        <UiChipGroup
          v-model="method"
          :options="methods"
          look="tile"
          :columns="1"
          label="Refund method"
        />
      </div>
    </div>
    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      :title="error.message"
    />
    <div class="flex items-center gap-3 rounded-2xl bg-sand p-4 max-sm:flex-wrap">
      <div class="flex flex-1 flex-col max-sm:basis-full">
        <span class="text-sm text-muted">{{ count }} item(s) to return</span>
        <span class="font-display text-2xl font-extrabold">{{ peso(preview?.refund_total) }}</span>
      </div>
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        size="xl"
        @click="emit('cancel')"
      />
      <UButton
        :label="label"
        color="primary"
        size="xl"
        class="max-sm:flex-1"
        :disabled="!canRefund"
        :loading="posting"
        @click="submit"
      />
    </div>
    <AppOwnerPinModal
      v-model:open="pinOpen"
      title="Owner authorization: refund"
      :requirements="preview?.required_authorizations ?? []"
      :reasons="[]"
      :preset-reason="reason"
      @authorized="post"
    />
    <span
      v-if="auth.canApprove"
      class="sr-only"
    >Owner refunds are logged with your name.</span>
  </div>
</template>
