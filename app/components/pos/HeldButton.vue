<script setup lang="ts">
/** Opens the held sales. Sits with the cart, where Hold puts them, away from the header's page links. */
defineProps<{ count: number }>()
</script>

<template>
  <button
    type="button"
    class="flex min-h-12 w-full shrink-0 items-center gap-3 px-4 text-left hover:bg-sand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-secondary-500"
  >
    <UIcon
      name="i-lucide-pause"
      class="size-6 shrink-0 text-secondary-500"
    />
    <span class="font-semibold">Held sales</span>
    <UBadge
      v-if="count"
      :label="String(count)"
      color="primary"
      class="min-w-7 justify-center rounded-full text-sm font-bold text-ink"
    />
    <span
      v-else
      class="text-sm text-muted"
    >None</span>
    <span class="ms-auto text-sm font-semibold text-secondary-500">Open</span>
  </button>
</template>
