<script setup lang="ts">
import type { Sale } from '~/types/api'

defineProps<{ sale: Sale | null }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ next: [] }>()

function print(path: string) {
  window.open(path, '_blank', 'noopener,width=420,height=720')
}
</script>

<template>
  <UModal
    v-model:open="open"
    :dismissible="false"
    :close="false"
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #content>
      <div
        v-if="sale"
        class="flex flex-col gap-5 p-6"
      >
        <div class="flex items-center gap-3">
          <span class="flex size-12 items-center justify-center rounded-full bg-success-50 text-success">
            <UIcon
              name="i-lucide-check"
              class="size-7"
            />
          </span>
          <div>
            <div class="text-sm font-semibold text-success">
              Sale complete
            </div>
            <h2 class="font-display text-2xl font-bold">
              {{ sale.number }}
            </h2>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <UiStatTile
            label="Total"
            :value="peso(sale.total)"
          />
          <UiStatTile
            :label="sale.payment_method === 'cash' ? 'Change to give' : sale.payment_method === 'account' ? 'Charged' : 'Paid by'"
            :value="sale.payment_method === 'cash' ? peso(sale.change_due) : sale.payment_method === 'account' ? peso(sale.balance_due) : sale.payment_method_label"
            :tone="sale.payment_method === 'cash' ? 'success' : 'default'"
          />
          <UiStatTile
            label="Customer"
            :value="sale.customer?.name ?? ''"
            :sub="sale.payment_reference ? `Ref ${sale.payment_reference}` : undefined"
          />
        </div>
        <div class="rounded-2xl bg-sand p-4">
          <div class="mb-2 text-sm font-semibold text-muted">
            Stock after this sale
          </div>
          <ul class="flex flex-col gap-1 text-[15px]">
            <li
              v-for="line in sale.lines"
              :key="line.id"
              class="flex justify-between gap-3"
            >
              <span>{{ line.name }}</span>
              <span
                class="font-semibold"
                :class="line.qty_on_hand_after < 0 ? 'text-error' : ''"
              >{{ qty(line.qty_on_hand_after, line.unit) }} left</span>
            </li>
          </ul>
        </div>
        <div class="flex flex-wrap gap-2">
          <UButton
            label="Print receipt"
            icon="i-lucide-printer"
            color="secondary"
            variant="outline"
            size="xl"
            @click="print(`/print/receipt/${sale.id}`)"
          />
          <UButton
            label="A4 invoice"
            icon="i-lucide-file-text"
            color="secondary"
            variant="outline"
            size="xl"
            @click="print(`/print/invoice/${sale.id}`)"
          />
          <UButton
            label="New sale"
            color="primary"
            size="xl"
            class="ms-auto min-w-44"
            @click="emit('next'); open = false"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
