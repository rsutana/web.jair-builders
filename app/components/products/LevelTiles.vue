<script setup lang="ts">
import type { ProductListMeta } from '~/types/api'

/**
 * KPI tiles above the product list that also filter it: how many products are at each stock level.
 * Pressing one keeps only those in the list, pressing it again shows all. Kept in the URL by `useProductFilters()`.
 */
defineProps<{
  /** Products per stock level, from the list's `meta`; they follow its search, category and brand. */
  counts?: ProductListMeta['counts']
  /** The counts are on their way. */
  loading?: boolean
}>()

const { filter, levels, link } = useProductFilters()
</script>

<template>
  <div
    role="group"
    aria-label="Filter by stock level"
    class="grid grid-cols-2 gap-3 xl:grid-cols-4"
  >
    <!-- Grey at zero: nothing there needs a warning color. -->
    <UiStatTile
      v-for="level in levels(counts)"
      :key="level.value"
      :label="level.label"
      :icon="level.icon"
      :value="level.count?.toLocaleString() ?? '—'"
      :sub="level.sub"
      :tone="level.count ? level.tone : 'neutral'"
      :loading="loading"
      :pressed="filter === level.value"
      @press="navigateTo(link({ filter: filter === level.value ? 'all' : level.value }))"
    />
  </div>
</template>
