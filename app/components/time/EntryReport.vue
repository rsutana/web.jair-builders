<script setup lang="ts">
import type { TimeEntry, TimeEntryList } from '~/types/api'

/**
 * Time report with its period filters, total and pages: an employee's own (`/time-clock/entries`) or
 * everyone's (`/time-records`). `filters` adds more filters before the periods, `notice` something at the end
 * of the totals, `query` their values, `empty` the words for no rows.
 */
const props = defineProps<{
  path: string
  query?: Record<string, string | number | undefined>
  hasEmployee?: boolean
  selectable?: boolean
  empty?: { title: string, description: string }
}>()
const emit = defineEmits<{ select: [entry: TimeEntry] }>()

const api = useApi()
const { periods, period, customRange, query: periodQuery, pick, pickRange } = useTimePeriod()
const { storeId } = useStores()
const page = ref(1)
const perPage = ref(50)
const perPageOptions = [10, 20, 50, 100]

watch([periodQuery, () => props.query, perPage, storeId], () => {
  page.value = 1
}, { deep: true })

const { data: list, status, error, refresh } = useAsyncData(`time-report:${props.path}`, () => api.get<TimeEntryList>(props.path, {
  ...periodQuery.value,
  ...props.query,
  page: page.value,
  per_page: perPage.value
}), { watch: [periodQuery, () => props.query, page, perPage] })

const meta = computed(() => list.value?.meta)

defineExpose({ refresh })
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <slot
        name="filters"
        :meta="meta"
      />
      <UiChipGroup
        :model-value="period"
        :options="periods"
        label="Period"
        scroll
        @update:model-value="pick"
      >
        <UiDateRange
          :model-value="customRange"
          :max-days="366"
          @update:model-value="pickRange"
        />
      </UiChipGroup>
    </div>

    <div
      v-if="!meta && !error"
      aria-hidden="true"
      class="flex min-h-8 items-center gap-6"
    >
      <USkeleton class="h-4 w-36" />
      <USkeleton class="h-5 w-32" />
    </div>
    <div
      v-if="meta"
      class="flex flex-wrap items-center gap-x-6 gap-y-1"
      aria-live="polite"
    >
      <!-- The days the server chose for a named period; a custom range shows its own. -->
      <span
        v-if="!customRange"
        class="font-semibold"
      >{{ dayRange({ from: meta.first_day, to: meta.last_day }) }}</span>
      <span class="text-muted">Worked <strong class="font-display text-xl text-highlighted">{{ hours(meta.total_hours) }}</strong></span>
      <span class="text-muted">Breaks {{ hours(meta.break_hours) }}, not counted</span>
      <slot
        name="notice"
        :meta="meta"
      />
    </div>

    <UiLoadError
      v-if="error && !list"
      title="The time report could not be loaded"
      @retry="refresh()"
    />
    <UEmpty
      v-else-if="list && !list.data.length && status !== 'pending'"
      icon="i-lucide-clock"
      :title="empty?.title ?? 'No time records'"
      :description="empty?.description ?? 'Nothing was recorded on these days. Pick another period.'"
    />
    <TimeEntryTable
      v-else-if="list?.data.length"
      :entries="list.data"
      :has-employee="hasEmployee"
      :selectable="selectable"
      :aria-busy="status === 'pending'"
      @select="(entry: TimeEntry) => emit('select', entry)"
    />
    <UiListSkeleton
      v-else
      look="line"
      :rows="6"
      class="rounded-2xl bg-default px-4 ring ring-line"
    />

    <div
      v-if="(meta?.total ?? 0) > perPageOptions[0]!"
      class="flex flex-wrap items-center justify-between gap-3"
    >
      <label class="flex items-center gap-2 text-muted">
        Rows
        <USelect
          v-model="perPage"
          :items="perPageOptions"
          class="w-24"
        />
      </label>
      <UPagination
        v-if="(meta?.last_page ?? 1) > 1"
        v-model:page="page"
        :total="meta?.total ?? 0"
        :items-per-page="meta?.per_page ?? perPage"
      />
    </div>
  </div>
</template>
