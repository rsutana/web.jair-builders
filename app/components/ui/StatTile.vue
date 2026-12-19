<script setup lang="ts">
import type { StatTone } from './StatIcon.vue'

withDefaults(defineProps<{
  label: string
  value: string
  sub?: string
  tone?: StatTone
  /** Iconify name, shown in a box tinted by `tone`; sits above the label on narrow tiles. */
  icon?: string
}>(), { tone: 'default' })
</script>

<template>
  <div class="@container flex flex-col gap-1 rounded-2xl bg-default p-4 ring ring-line">
    <div
      class="flex flex-col items-start gap-2 @[160px]:flex-row @[160px]:items-center @[160px]:gap-2.5"
      :class="icon ? 'mb-1' : ''"
    >
      <UiStatIcon
        v-if="icon"
        :name="icon"
        :tone="tone"
      />
      <span class="text-sm font-semibold text-muted">{{ label }}</span>
    </div>
    <span
      class="font-display text-lg font-extrabold @[175px]:text-2xl"
      :class="{ 'text-success': tone === 'success', 'text-warning': tone === 'warning', 'text-error': tone === 'error' }"
    >{{ value }}</span>
    <span
      v-if="sub"
      class="text-sm text-muted"
    >{{ sub }}</span>
  </div>
</template>
