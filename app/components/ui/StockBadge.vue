<script setup lang="ts">
import type { StockStatus } from '~/types/api'

const props = defineProps<{ status: StockStatus }>()

const look = computed(() => ({
  in_stock: { label: 'In stock', color: 'success' as const, icon: 'i-lucide-check' },
  low: { label: 'Low', color: 'warning' as const, icon: 'i-lucide-triangle-alert' },
  out: { label: 'Out', color: 'error' as const, icon: 'i-lucide-circle-x' },
  not_stocked: { label: 'Not stocked here', color: 'neutral' as const, icon: 'i-lucide-minus' },
  new: { label: 'New', color: 'info' as const, icon: 'i-lucide-sparkles' }
})[props.status])
</script>

<template>
  <UBadge
    :label="look.label"
    :color="look.color"
    :icon="look.icon"
    variant="soft"
    size="md"
    class="font-bold"
  />
</template>
