<script setup lang="ts">
defineProps<{ label: string, value: string, sub?: string, tone?: 'default' | 'success' | 'warning' | 'error' }>()
</script>

<template>
  <div class="flex flex-col gap-1 rounded-2xl bg-default p-4 ring ring-line">
    <span class="text-sm font-semibold text-muted">{{ label }}</span>
    <span
      class="font-display text-2xl font-extrabold"
      :class="{ 'text-success': tone === 'success', 'text-warning': tone === 'warning', 'text-error': tone === 'error' }"
    >{{ value }}</span>
    <span
      v-if="sub"
      class="text-sm text-muted"
    >{{ sub }}</span>
  </div>
</template>
