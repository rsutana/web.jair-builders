<script setup lang="ts">
import type { StatTone } from './StatIcon.vue'

withDefaults(defineProps<{
  label: string
  value: string
  sub?: string
  tone?: StatTone
  /** Iconify name, shown in a box tinted by `tone`; sits above the label on narrow tiles. */
  icon?: string
  /** Set (true or false) on a tile that filters the list below it: the whole tile becomes a toggle button. */
  pressed?: boolean
  /** The value is not known yet: bars instead of it and of `sub`. */
  loading?: boolean
}>(), { tone: 'default', pressed: undefined })

defineEmits<{ press: [] }>()
</script>

<template>
  <div
    class="@container relative flex flex-col gap-1 rounded-2xl p-4 transition-colors"
    :class="pressed ? 'bg-secondary-50 ring-2 ring-secondary-500' : ['bg-default ring ring-line', { 'hover:ring-secondary-500': pressed === false }]"
  >
    <div
      class="flex flex-col items-start gap-2 @[160px]:flex-row @[160px]:items-center @[160px]:gap-2.5"
      :class="icon ? 'mb-1' : ''"
    >
      <UiStatIcon
        v-if="icon"
        :name="icon"
        :tone="tone"
      />
      <!-- The label's button covers the whole tile. -->
      <button
        v-if="pressed !== undefined"
        type="button"
        :aria-pressed="pressed"
        class="text-start text-sm font-semibold text-muted outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-secondary-500"
        @click="$emit('press')"
      >
        {{ label }}
      </button>
      <span
        v-else
        class="text-sm font-semibold text-muted"
      >{{ label }}</span>
      <UIcon
        v-if="pressed"
        name="i-lucide-circle-check"
        class="absolute top-4 right-4 size-5 text-secondary-500"
      />
    </div>
    <div
      v-if="loading"
      class="flex flex-col"
    >
      <span class="sr-only">Loading</span>
      <span
        aria-hidden="true"
        class="flex h-7 items-center @[175px]:h-8"
      ><USkeleton class="h-5 w-24 @[175px]:h-6" /></span>
      <span
        v-if="sub"
        aria-hidden="true"
        class="mt-1 flex h-5 items-center"
      ><USkeleton class="h-3 w-32 max-w-full" /></span>
    </div>
    <span
      v-else
      class="font-display text-lg font-extrabold @[175px]:text-2xl"
      :class="{ 'text-success': tone === 'success', 'text-warning': tone === 'warning', 'text-error': tone === 'error' }"
    >{{ value }}</span>
    <span
      v-if="sub && !loading"
      class="text-sm text-muted"
    >{{ sub }}</span>
  </div>
</template>
