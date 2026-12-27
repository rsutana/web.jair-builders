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
        class="group/row -mx-2 flex min-h-11 items-start gap-3 rounded-lg border-b border-muted px-2 py-2.5 transition-colors hover:bg-secondary-50 active:bg-secondary-100"
      >
        <UBadge
          :label="item.tag"
          :color="TONE[item.tone]"
          variant="soft"
        />
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="text-[15px] font-semibold">{{ item.title }}</span>
          <span class="text-sm text-muted">{{ item.sub }}</span>
        </span>
        <UIcon
          name="i-lucide-chevron-right"
          class="size-5 shrink-0 self-center text-dimmed transition-[color,translate] group-hover/row:text-secondary-500 motion-safe:group-hover/row:translate-x-0.5"
        />
      </NuxtLink>
    </li>
  </ul>
</template>
