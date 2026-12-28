<script setup lang="ts">
import type { ActionResult, StockTransfer, StockTransferLine } from '~/types/api'

/** One transfer: what was sent and what arrived. The receiving store counts it here, the sender can take it back until then. */
const props = defineProps<{ transfer: StockTransfer }>()
const emit = defineEmits<{ changed: [transfer: StockTransfer] }>()
/** The count is shown instead of the details. */
const counting = defineModel<boolean>('counting', { default: false })

const api = useApi()
const toast = useToast()
const { find } = useLookups()
const { busy, error, run } = useAction()
const cancelOpen = ref(false)
const note = ref('')
const counts = ref<{ line: StockTransferLine, good?: number, damaged: number }[]>([])

watch(counting, (isCounting) => {
  if (isCounting) {
    note.value = ''
    counts.value = props.transfer.lines.map(line => ({ line, good: undefined, damaged: 0 }))
  }
}, { immediate: true })

const isCounted = computed(() => counts.value.every(({ good }) => good !== undefined && good !== null))
const missing = computed(() => counts.value.filter(row => missingOf(row) > 0))
const canPost = computed(() => isCounted.value && (!missing.value.length || note.value.trim() !== ''))

function missingOf({ line, good, damaged }: { line: StockTransferLine, good?: number, damaged: number }): number {
  return Math.round((line.qty_sent - (good ?? 0) - damaged) * 1000) / 1000
}

function allArrived() {
  for (const row of counts.value) {
    row.good = row.line.qty_sent - row.damaged
  }
}

/** "8 good · 1 damaged · 1 missing" */
function resultText(line: StockTransferLine): string {
  return [
    `${qty(line.qty_received, line.unit)} good`,
    line.qty_damaged ? `${qty(line.qty_damaged)} damaged` : '',
    line.qty_missing ? `${qty(line.qty_missing)} missing` : ''
  ].filter(Boolean).join(' · ')
}

async function receive() {
  const result = await run(() => api.post<ActionResult<StockTransfer>>(`/transfers/${props.transfer.id}/receive`, {
    note: note.value.trim() || null,
    lines: counts.value.map(({ line, good, damaged }) => ({ line_id: line.id, qty_good: good, qty_damaged: damaged || 0 }))
  }))
  if (result) {
    toast.add({
      title: `${result.number} received`,
      description: result.data.has_missing ? `Added to ${result.data.to_store.name}. The missing units are in the Stock transfers report.` : `Added to the stock of ${result.data.to_store.name}.`,
      color: result.data.has_missing ? 'warning' : 'success',
      icon: 'i-lucide-check'
    })
    counting.value = false
    emit('changed', result.data)
  }
}

async function cancel() {
  const result = await run(() => api.post<ActionResult<StockTransfer>>(`/transfers/${props.transfer.id}/cancel`))
  if (result) {
    toast.add({ title: `${result.number} cancelled`, description: `Everything is back in the stock of ${result.data.from_store.name}.`, color: 'neutral' })
    cancelOpen.value = false
    emit('changed', result.data)
  }
}
</script>

<template>
  <div
    v-if="counting"
    class="flex flex-col gap-4"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="grow basis-60 text-muted">
        Count every item. This can be done only once.
      </p>
      <UButton
        label="Everything arrived"
        icon="i-lucide-check-check"
        color="neutral"
        variant="outline"
        @click="allArrived"
      />
    </div>
    <ul class="flex flex-col gap-2">
      <li
        v-for="row in counts"
        :key="row.line.id"
        class="flex flex-col gap-3 rounded-xl bg-concrete p-3 ring ring-line"
      >
        <div class="flex items-start justify-between gap-3">
          <span class="flex flex-col">
            <span class="font-semibold">{{ row.line.name }}</span>
            <span class="text-sm text-muted">{{ row.line.sku }} · sent {{ qty(row.line.qty_sent, row.line.unit) }}</span>
          </span>
          <UBadge
            :label="row.good === undefined || row.good === null ? 'Not counted' : missingOf(row) > 0 ? `${qty(missingOf(row))} missing` : row.damaged ? 'Has damage' : 'Complete'"
            :color="row.good === undefined || row.good === null ? 'neutral' : missingOf(row) > 0 || row.damaged ? 'warning' : 'success'"
            variant="soft"
          />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <UFormField label="Good">
            <UInputNumber
              v-model="row.good"
              :min="0"
              :max="row.line.qty_sent - row.damaged"
              :step="row.line.is_decimal_qty ? 0.5 : 1"
              :step-snapping="!row.line.is_decimal_qty"
              placeholder="Count"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Damaged">
            <UInputNumber
              v-model="row.damaged"
              :min="0"
              :max="row.line.qty_sent - (row.good ?? 0)"
              :step="row.line.is_decimal_qty ? 0.5 : 1"
              :step-snapping="!row.line.is_decimal_qty"
              class="w-full"
            />
          </UFormField>
        </div>
      </li>
    </ul>
    <UiField
      label="Note"
      :required="missing.length > 0"
      info="Needed when something is missing: what happened, who was told."
      :error="error?.field('note')"
    >
      <UInput
        v-model="note"
        class="w-full"
        maxlength="255"
      />
    </UiField>
    <div class="flex justify-end gap-2">
      <UButton
        label="Back"
        color="neutral"
        variant="outline"
        @click="counting = false"
      />
      <UButton
        :label="missing.length && isCounted ? `Receive with ${missing.length} short` : 'Receive'"
        icon="i-lucide-package-check"
        color="primary"
        :loading="busy"
        :disabled="!canPost"
        @click="receive"
      />
    </div>
  </div>

  <div
    v-else
    class="flex flex-col gap-5"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <UBadge
        :label="transfer.status_label"
        :color="find('transfer-statuses', transfer.status)?.tone ?? 'neutral'"
        :icon="find('transfer-statuses', transfer.status)?.icon ?? undefined"
        variant="soft"
        size="lg"
      />
      <span class="font-semibold">{{ transfer.from_store.name }} → {{ transfer.to_store.name }}</span>
    </div>
    <div class="flex flex-col gap-1 text-sm text-muted">
      <span>Sent by {{ transfer.sent_by }} · {{ when(transfer.created_at) }}</span>
      <span v-if="transfer.note">“{{ transfer.note }}”</span>
      <span v-if="transfer.closed_by">{{ transfer.status_label }} by {{ transfer.closed_by }} · {{ when(transfer.closed_at) }}</span>
      <span v-if="transfer.closing_note">“{{ transfer.closing_note }}”</span>
    </div>

    <ul class="flex flex-col divide-y divide-line rounded-xl bg-concrete px-4 ring ring-line">
      <li
        v-for="line in transfer.lines"
        :key="line.id"
        class="flex items-start justify-between gap-3 py-3"
      >
        <span class="flex min-w-0 flex-col">
          <span class="font-semibold">{{ line.name }}</span>
          <span class="text-sm text-muted">{{ line.sku }}</span>
        </span>
        <span class="flex shrink-0 flex-col items-end">
          <span class="font-semibold">{{ qty(line.qty_sent, line.unit) }}</span>
          <span
            v-if="transfer.status === 'received'"
            class="text-sm"
            :class="line.qty_missing || line.qty_damaged ? 'text-warning' : 'text-success'"
          >{{ resultText(line) }}</span>
        </span>
      </li>
    </ul>

    <div class="flex flex-wrap justify-end gap-2">
      <UButton
        v-if="transfer.can_cancel"
        label="Cancel transfer"
        icon="i-lucide-undo-2"
        color="error"
        variant="outline"
        @click="cancelOpen = true"
      />
      <UButton
        v-if="transfer.can_receive"
        label="Count and receive"
        icon="i-lucide-package-check"
        color="primary"
        @click="counting = true"
      />
    </div>

    <UModal
      v-model:open="cancelOpen"
      :title="`Cancel ${transfer.number}?`"
      :description="`The goods go back into the stock of ${transfer.from_store.name}.`"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Keep it"
            color="neutral"
            variant="outline"
            @click="cancelOpen = false"
          />
          <UButton
            label="Cancel transfer"
            color="error"
            :loading="busy"
            @click="cancel"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
