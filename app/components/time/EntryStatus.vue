<script setup lang="ts">
import type { TimeEntry } from '~/types/api'

/** When an entry ended: the time, or that it still runs or was never closed. */
const props = defineProps<{ entry: TimeEntry }>()

/** Ended after midnight: the row stays under the day the shift started. */
const isNextDay = computed(() => !!props.entry.ended_at && toTimeInput(props.entry.ended_at).slice(0, 10) > props.entry.work_date)
</script>

<template>
  <UBadge
    v-if="entry.state === 'missing_time_out'"
    label="No time out"
    icon="i-lucide-triangle-alert"
    color="error"
    variant="soft"
  />
  <UBadge
    v-else-if="entry.state === 'running'"
    label="Now"
    icon="i-lucide-timer"
    color="success"
    variant="soft"
  />
  <span
    v-else
    class="whitespace-nowrap"
  >{{ clockTime(entry.ended_at) }}<span
    v-if="isNextDay"
    class="ms-1 text-sm text-muted"
  >next day</span></span>
</template>
