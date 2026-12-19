<script setup lang="ts">
import type { HeldSale } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ items: HeldSale[] }>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const pos = usePosStore()
const toast = useToast()
const { busy, run } = useAction({ toastErrors: true })
const busyId = ref<number | null>(null)

async function resume(held: HeldSale) {
  if (!pos.isEmpty) {
    toast.add({ title: 'Hold or finish the current sale first.', color: 'warning' })

    return
  }
  busyId.value = held.id
  await run(async () => {
    const resumed = await api.post<HeldSale>(`/held-sales/${held.id}/resume`)
    await pos.restore(resumed.customer!, (resumed.lines ?? []).map(line => ({ product: line.product, qty: line.qty, discount_pct: line.discount_pct })))
    open.value = false
    emit('changed')
  })
}

async function discard(held: HeldSale) {
  busyId.value = held.id
  await run(async () => {
    await api.del(`/held-sales/${held.id}`)
    toast.add({ title: `${held.number} discarded. Its stock is available again.`, color: 'neutral' })
    emit('changed')
  })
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
          class="flex items-center justify-end gap-3 rounded-xl bg-default p-3 ring ring-line max-sm:flex-wrap"
        >
          <div class="flex min-w-0 flex-1 flex-col max-sm:basis-full">
            <span class="font-semibold">{{ held.number }} · {{ held.customer?.name }}</span>
            <span class="text-sm text-muted">{{ held.lines?.length }} line(s) · about {{ peso(held.estimated_total) }} · {{ when(held.created_at) }} · {{ held.user?.name }}</span>
          </div>
          <UButton
            label="Discard"
            color="error"
            variant="ghost"
            :loading="busy && busyId === held.id"
            @click="discard(held)"
          />
          <UButton
            label="Resume"
            color="secondary"
            size="xl"
            :loading="busy && busyId === held.id"
            @click="resume(held)"
          />
        </li>
      </ul>
    </template>
  </UModal>
</template>
