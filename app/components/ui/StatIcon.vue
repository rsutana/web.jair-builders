<script setup lang="ts">
export type StatTone = 'default' | 'success' | 'warning' | 'error'

/** Icon of a KPI, in a box tinted by `tone`. */
withDefaults(defineProps<{ name: string, tone?: StatTone }>(), { tone: 'default' })

/** Static class strings so Tailwind sees them. */
const TONES: Record<StatTone, string> = {
  default: 'bg-secondary-100 text-secondary-500',
  success: 'bg-success-50 text-success-500',
  warning: 'bg-warning-50 text-warning-500',
  error: 'bg-error-50 text-error-500'
}
</script>

<template>
  <span
    class="flex size-10 shrink-0 items-center justify-center rounded-lg"
    :class="TONES[tone]"
  >
    <UIcon
      :name="name"
      class="size-5"
    />
  </span>
</template>
