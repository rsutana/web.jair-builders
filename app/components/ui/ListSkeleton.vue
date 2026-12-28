<script setup lang="ts">
/** Placeholder rows while a list loads: a stack of white cards, or lines inside a card. */
withDefaults(defineProps<{ rows?: number, look?: 'card' | 'line' }>(), { rows: 4, look: 'card' })

const NAMES = ['w-52', 'w-40', 'w-60', 'w-44', 'w-48']
</script>

<template>
  <div
    class="flex flex-col"
    :class="look === 'card' ? 'gap-3' : ''"
  >
    <span class="sr-only">Loading</span>
    <div
      v-for="row in rows"
      :key="row"
      aria-hidden="true"
      class="flex items-center gap-4"
      :class="look === 'card' ? 'min-h-20 rounded-2xl bg-default p-4 ring ring-line' : 'min-h-14 border-b border-muted py-2 last:border-b-0'"
    >
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <USkeleton
          class="h-4 max-w-full"
          :class="NAMES[row % NAMES.length]"
        />
        <USkeleton class="h-3 w-32 max-w-full" />
      </div>
      <USkeleton
        class="shrink-0"
        :class="look === 'card' ? 'h-12 w-24' : 'h-4 w-16'"
      />
    </div>
  </div>
</template>
