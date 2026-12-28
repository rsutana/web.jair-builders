<script setup lang="ts">
import type { Paginated, PurchaseOrderRow, PurchaseOrderStatus } from '~/types/api'

definePageMeta({ permission: 'manage-purchasing' })

const api = useApi()
const toast = useToast()
const creating = ref(false)
const { run } = useAction()
const { showsSeveral } = useStores()

const { data, status, refresh } = useAsyncData('purchase-orders', () => api.get<Paginated<PurchaseOrderRow>>('/purchase-orders'))

const STATUS: Record<PurchaseOrderStatus, 'info' | 'warning' | 'success' | 'neutral' | 'error'> = {
  draft: 'neutral',
  ordered: 'info',
  partially_received: 'warning',
  received: 'success',
  cancelled: 'error'
}

function canReceive(order: PurchaseOrderRow): boolean {
  return order.status === 'ordered' || order.status === 'partially_received'
}

async function markOrdered(order: PurchaseOrderRow) {
  await run(async () => {
    await api.patch(`/purchase-orders/${order.id}`, { status: 'ordered' })
    toast.add({ title: `${order.number} ordered`, color: 'success' })
    refresh()
  })
}

function onSaved() {
  creating.value = false
  refresh()
}
</script>

<template>
  <AppPagePanel
    title="Purchase orders"
    description="Ordering and receiving are separate: stock changes only when a receipt is posted."
  >
    <template #actions>
      <UButton
        to="/purchasing/receive/direct"
        label="Direct receipt"
        icon="i-lucide-package-plus"
        color="neutral"
        variant="outline"
      />
      <UButton
        label="New PO"
        icon="i-lucide-plus"
        color="secondary"
        @click="creating = true"
      />
    </template>

    <UiLoadError
      v-if="status === 'error'"
      title="Purchase orders could not be loaded"
      @retry="refresh()"
    />
    <UiListSkeleton
      v-else-if="status === 'pending' && !data?.data.length"
      :rows="6"
    />
    <UEmpty
      v-else-if="!data?.data.length"
      icon="i-lucide-truck"
      title="No purchase orders yet"
    />
    <div
      v-else
      class="flex flex-col gap-3"
    >
      <div
        v-for="order in data?.data ?? []"
        :key="order.id"
        class="flex flex-wrap items-center gap-4 rounded-2xl bg-default p-4 ring ring-line"
      >
        <div class="flex min-w-0 flex-1 flex-col gap-1 max-sm:basis-full">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-display text-lg font-bold">{{ order.number }}</span>
            <UBadge
              :label="order.status_label"
              :color="STATUS[order.status] ?? 'neutral'"
              variant="soft"
            />
          </div>
          <span class="text-[15px] font-semibold">{{ order.supplier.name }}<template v-if="showsSeveral"> → {{ order.store.name }}</template></span>
          <span class="text-sm text-muted">
            {{ order.ordered_at ? `Ordered ${shortDate(order.ordered_at)}` : 'Draft' }}{{ order.due_date ? ` · due ${shortDate(order.due_date)}` : '' }} · {{ order.line_count }} line(s) · {{ peso(order.total) }}
          </span>
          <div
            v-if="order.status !== 'draft'"
            class="flex items-center gap-2"
          >
            <UProgress
              :model-value="order.received_pct ?? 0"
              size="sm"
              :color="order.received_pct === 100 ? 'success' : 'secondary'"
              class="max-w-64"
            />
            <span class="text-sm text-muted">{{ order.received_pct ?? 0 }}% of ordered units received</span>
          </div>
        </div>
        <UButton
          v-if="order.status === 'draft'"
          label="Mark ordered"
          color="secondary"
          variant="outline"
          class="max-sm:flex-1"
          @click="markOrdered(order)"
        />
        <UButton
          v-if="canReceive(order)"
          :to="`/purchasing/receive/${order.id}`"
          label="Receive goods"
          icon="i-lucide-package-check"
          color="primary"
          class="max-sm:flex-1"
        />
        <UBadge
          v-else-if="order.status === 'received'"
          label="Fully received"
          color="success"
          variant="subtle"
          size="lg"
        />
      </div>
    </div>

    <USlideover
      v-model:open="creating"
      title="New purchase order"
      description="Pick a supplier, add lines from the reorder list, save as Draft, then mark Ordered."
      :ui="{ content: 'max-w-2xl', body: 'bg-concrete' }"
    >
      <template #body>
        <PurchasingPurchaseOrderForm
          @saved="onSaved"
          @cancel="creating = false"
        />
      </template>
    </USlideover>
  </AppPagePanel>
</template>
