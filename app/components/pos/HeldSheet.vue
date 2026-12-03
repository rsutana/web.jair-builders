<script setup lang="ts">
import type { HeldSale } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ items: HeldSale[] }>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const pos = usePosStore()
const toast = useToast()
const busy = ref<number | null>(null)

async function resume(held: HeldSale) {
  if (!pos.isEmpty) {
    toast.add({ title: 'Hold or finish the current sale first.', color: 'warning' })

    return
  }
  busy.value = held.id
  try {
    const resumed = await api.post<HeldSale>(`/held-sales/${held.id}/resume`)
    await pos.restore(resumed.customer!, (resumed.lines ?? []).map(line => ({ product: line.product, qty: line.qty, discount_pct: line.discount_pct })))
    open.value = false
    emit('changed')
  } catch (caught) {
    toast.add({ title: (caught as ApiError).message, color: 'error' })
  } finally {
    busy.value = null
  }
}

async function discard(held: HeldSale) {
  busy.value = held.id
  try {
    await api.del(`/held-sales/${held.id}`)
    toast.add({ title: `${held.number} discarded. Its stock is available again.`, color: 'neutral' })
    emit('changed')
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Held sales"
    description="Held quantities stay reserved until resumed or the end of the day."
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #body>
      <UEmpty
        v-if="!props.items.length"
        icon="i-lucide-pause"
        title="No held sales"
      />
      <ul class="flex flex-col gap-2">
        <li
          v-for="held in props.items"
          :key="held.id"
          class="flex items-center gap-3 rounded-xl bg-default p-3 ring ring-line"
        >
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="font-semibold">{{ held.number }} · {{ held.customer?.name }}</span>
            <span class="text-sm text-muted">{{ held.lines?.length }} line(s) · about {{ peso(held.estimated_total) }} · {{ when(held.created_at) }} · {{ held.user?.name }}</span>
          </div>
          <UButton
            label="Discard"
            color="error"
            variant="ghost"
            :loading="busy === held.id"
            @click="discard(held)"
          />
          <UButton
            label="Resume"
            color="secondary"
            size="xl"
            :loading="busy === held.id"
            @click="resume(held)"
          />
        </li>
      </ul>
    </template>
  </UModal>
</template>
