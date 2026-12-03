<script setup lang="ts">
import type { AdjustmentMode, AdjustmentReason, Product, StockAdjustment } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

const props = defineProps<{ product: Product }>()
const emit = defineEmits<{ posted: [adjustment: StockAdjustment], cancel: [] }>()

const api = useApi()
const toast = useToast()
const mode = ref<AdjustmentMode>('count')
const buffer = ref('')
const sign = ref<1 | -1>(-1)
const reason = ref<AdjustmentReason | null>(null)
const note = ref('')
const confirming = ref(false)
const posting = ref(false)
const error = ref<ApiError | null>(null)

const reasons: { value: AdjustmentReason, label: string }[] = [
  { value: 'damaged', label: 'Damaged' },
  { value: 'expired', label: 'Expired' },
  { value: 'theft_or_loss', label: 'Theft or loss' },
  { value: 'count_correction', label: 'Count correction' },
  { value: 'found_stock', label: 'Found stock' },
  { value: 'opening_balance', label: 'Opening balance' }
]
const modes = [
  { value: 'count' as const, label: 'Counted quantity' },
  { value: 'delta' as const, label: 'Adjust by ±' }
]

watch([mode, buffer, sign, reason], () => {
  confirming.value = false
})
watch(mode, () => {
  buffer.value = ''
})

const value = computed(() => Number.parseFloat(buffer.value))
const hasValue = computed(() => buffer.value !== '' && !Number.isNaN(value.value))
const change = computed(() => {
  if (!hasValue.value) {
    return 0
  }

  return mode.value === 'count' ? Math.round((value.value - props.product.qty_on_hand) * 1000) / 1000 : sign.value * value.value
})
const after = computed(() => Math.round((props.product.qty_on_hand + change.value) * 1000) / 1000)
const canPost = computed(() => hasValue.value && change.value !== 0 && after.value >= 0 && reason.value !== null)
const postLabel = computed(() => {
  if (!hasValue.value) return 'Enter a quantity'
  if (change.value === 0) return 'No change to post'
  if (after.value < 0) return 'Stock can’t go below 0'
  if (!reason.value) return 'Pick a reason'

  return confirming.value ? 'Yes, post adjustment' : 'Review and post'
})

async function post() {
  if (!confirming.value) {
    confirming.value = true

    return
  }
  posting.value = true
  error.value = null
  try {
    const adjustment = await api.post<StockAdjustment>('/stock/adjustments', {
      product_id: props.product.id,
      mode: mode.value,
      qty: mode.value === 'count' ? value.value : change.value,
      reason: reason.value,
      note: note.value || null
    })
    toast.add({
      title: `${adjustment.number} posted`,
      description: `${props.product.name} is now ${qty(adjustment.qty_after, props.product.unit)}. See Movements.`,
      color: 'success',
      icon: 'i-lucide-check'
    })
    emit('posted', adjustment)
  } catch (caught) {
    error.value = caught as ApiError
    confirming.value = false
  } finally {
    posting.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex items-baseline justify-between rounded-xl bg-sand p-3">
      <span class="text-muted">In the system</span>
      <span class="font-display text-xl font-bold">{{ qty(product.qty_on_hand, product.unit) }}</span>
    </div>

    <UiChipGroup
      v-model="mode"
      :options="modes"
      look="tile"
      label="How to enter the change"
    />

    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-xl bg-default p-3 ring-2 ring-secondary-500">
        <div class="text-xs font-semibold text-muted">
          {{ mode === 'count' ? 'Counted' : sign < 0 ? 'Remove' : 'Add' }}
        </div>
        <div class="font-display text-xl font-bold">
          {{ qty(buffer || '0', product.unit) }}
        </div>
      </div>
      <div class="rounded-xl bg-sand p-3">
        <div class="text-xs font-semibold text-muted">
          Change
        </div>
        <div
          class="font-display text-xl font-bold"
          :class="change < 0 ? 'text-error' : change > 0 ? 'text-success' : ''"
        >
          {{ hasValue ? signedQty(change, product.unit) : '—' }}
        </div>
      </div>
      <div class="rounded-xl bg-sand p-3">
        <div class="text-xs font-semibold text-muted">
          After
        </div>
        <div
          class="font-display text-xl font-bold"
          :class="after < 0 ? 'text-error' : ''"
        >
          {{ qty(after, product.unit) }}
        </div>
      </div>
    </div>

    <UiTouchKeypad
      v-model="buffer"
      :allow-decimal="product.is_decimal_qty"
      :max-length="7"
      :extra="mode === 'delta' ? '±' : '00'"
      @sign="sign = sign === 1 ? -1 : 1"
    />

    <div class="flex flex-col gap-2">
      <span class="text-[15px] font-semibold">Reason</span>
      <UiChipGroup
        v-model="reason"
        :options="reasons"
        look="tile"
        :columns="3"
        label="Reason"
      />
    </div>

    <UFormField
      label="Note"
      hint="optional"
    >
      <UInput
        v-model="note"
        class="w-full"
        placeholder="Where, who counted, supplier claim no."
      />
    </UFormField>

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      :title="error.field('qty') ?? error.message"
    />

    <UAlert
      v-if="confirming && canPost"
      color="warning"
      variant="soft"
      icon="i-lucide-triangle-alert"
      :title="`Post ${signedQty(change, product.unit)} to ${product.name}?`"
      :description="`Stock becomes ${qty(after, product.unit)}. Reason: ${reasons.find(r => r.value === reason)?.label}. This is logged with your name.`"
    />

    <div class="flex gap-2">
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        size="xl"
        @click="emit('cancel')"
      />
      <UButton
        :label="postLabel"
        :color="confirming && canPost ? 'success' : 'primary'"
        size="xl"
        block
        class="flex-1"
        :disabled="!canPost"
        :loading="posting"
        @click="post"
      />
    </div>
  </div>
</template>
