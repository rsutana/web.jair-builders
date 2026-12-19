<script setup lang="ts">
import type { DashboardSummary } from '~/types/api'

/** "Needs your attention" rows: each links to the screen that settles it. */
defineProps<{ items: DashboardSummary['attention'] }>()

const TONE = { warning: 'warning', error: 'error', info: 'info' } as const
</script>

<template>
  <ul class="flex flex-col">
    <li
      v-for="(item, index) in items"
      :key="index"
    >
      <NuxtLink
        :to="item.link"
        class="flex min-h-11 items-start gap-3 border-b border-muted py-2.5"
      >
        <UBadge
          :label="item.tag"
          :color="TONE[item.tone]"
          variant="soft"
        />
        <span class="flex flex-col">
          <span class="text-[15px] font-semibold">{{ item.title }}</span>
          <span class="text-sm text-muted">{{ item.sub }}</span>
        </span>
      </NuxtLink>
    </li>
  </ul>
</template>
