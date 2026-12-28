<script setup lang="ts">
import type { Report, ReportLibraryItem } from '~/types/api'
import { formatCell, isDocumentNumber } from '~/utils/report-format'

// One page for all reports: the side menu stays as it is while the next one loads.
definePageMeta({ key: 'reports', permission: 'view-reports' })

const route = useRoute()
const api = useApi()
// Same icons as the date filters on the dashboard and /sales.
const { periods, period, customRange, query, pick, pickRange } = usePeriodQuery([
  { value: 'today', label: 'Today', icon: 'i-lucide-sun' },
  { value: 'week', label: 'Last 7 days', icon: 'i-lucide-calendar-range' },
  { value: 'mtd', label: 'Month to date', icon: 'i-lucide-calendar-days' },
  { value: 'last-month', label: 'Last month', icon: 'i-lucide-history' }
], 'week')
const sortKey = ref<string | null>(null)
const sortDir = ref<1 | -1>(1)

/** Kept in the path; `/reports` alone opens the first. */
const reportKey = computed(() => String((route.params as { report?: string }).report || 'sales-summary'))

const { data: library, status: libraryStatus } = useAsyncData('report-library', () => api.get<ReportLibraryItem[]>('/reports'))
const { data: loaded, status, refresh } = useAsyncData(() => `report-${reportKey.value}`, () => api.get<Report>(`/reports/${reportKey.value}`, query.value), { watch: [query] })
/** Nuxt keeps the report before this one until the new one is there: that one is not shown under this name. */
const report = computed(() => loaded.value?.key === reportKey.value ? loaded.value : undefined)
const title = computed(() => report.value?.title ?? library.value?.find(({ key }) => key === reportKey.value)?.title ?? 'Reports')

watch(reportKey, () => {
  sortKey.value = null
})

const groups = computed(() => {
  const byGroup = new Map<string, ReportLibraryItem[]>()
  for (const item of library.value ?? []) {
    byGroup.set(item.group, [...(byGroup.get(item.group) ?? []), item])
  }

  return [...byGroup.entries()].map(([label, items]) => ({
    label,
    // The period goes along to the next report.
    items: items.map(item => ({ value: item.key, label: item.title, icon: item.icon, to: { path: `/reports/${item.key}`, query: route.query } }))
  }))
})

/** "Last 7 days · Dec 21 – Dec 27" → the days only: the selected pill already names the period. */
const periodDays = computed(() => report.value?.period_label.split(' · ').at(-1))

const rows = computed(() => {
  const list = [...(report.value?.rows ?? [])]
  const key = sortKey.value

  if (key) {
    list.sort((a, b) => {
      const x = a[key] ?? ''
      const y = b[key] ?? ''

      return (x > y ? 1 : x < y ? -1 : 0) * sortDir.value
    })
  }

  return list
})

function sort(key: string, align: string) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 1 ? -1 : 1
  } else {
    sortKey.value = key
    sortDir.value = align === 'right' ? -1 : 1
  }
}

function ariaSort(key: string): 'ascending' | 'descending' | 'none' {
  return sortKey.value !== key ? 'none' : sortDir.value === 1 ? 'ascending' : 'descending'
}

function tone(value: string): string {
  return value === 'success' ? 'text-success' : value === 'warning' ? 'text-warning' : value === 'error' ? 'text-error' : ''
}

function exportCsv() {
  window.open(api.url(`/reports/${reportKey.value}`, { ...query.value, format: 'csv' }), '_blank')
}

function printIt() {
  window.print()
}
</script>

<template>
  <AppPagePanel :title="title">
    <template #actions>
      <UButton
        label="Print / PDF"
        icon="i-lucide-printer"
        color="neutral"
        variant="outline"
        @click="printIt"
      />
      <UButton
        label="Export CSV"
        icon="i-lucide-download"
        color="secondary"
        @click="exportCsv"
      />
    </template>

    <div class="flex flex-col gap-5 xl:grid xl:grid-cols-[240px_1fr]">
      <UiSideNav
        label="Report library"
        :groups="groups"
        :active="reportKey"
        :loading="libraryStatus === 'pending' && !library"
      />

      <div class="flex min-w-0 flex-col gap-4">
        <UiLoadError
          v-if="status === 'error'"
          title="The report could not be loaded"
          @retry="refresh()"
        />
        <ReportsReportSkeleton v-else-if="!report" />
        <template v-else>
          <!-- With a period: text, then pills on the left and their dates on the right. Without: text and "As of" share a row. -->
          <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p
              class="text-muted"
              :class="report.periodic ? 'basis-full' : 'grow basis-80 max-sm:basis-full'"
            >
              <strong
                v-if="report.store"
                class="font-semibold text-highlighted"
              >{{ report.store }} · </strong>{{ report.description }}
            </p>
            <UiChipGroup
              v-if="report.periodic"
              :model-value="period"
              :options="periods"
              label="Period"
              scroll
              class="print:hidden"
              @update:model-value="pick"
            >
              <UiDateRange
                :model-value="customRange"
                :max-days="366"
                @update:model-value="pickRange"
              />
            </UiChipGroup>
            <!-- A custom range shows its days on its own pill; paper has no pills. -->
            <span
              class="items-center gap-1.5 text-sm font-semibold text-muted sm:ms-auto"
              :class="report.periodic && customRange ? 'hidden print:inline-flex' : 'inline-flex'"
            >
              <UIcon
                v-if="!report.periodic"
                name="i-lucide-calendar-clock"
                class="size-4 shrink-0"
              />
              {{ periodDays }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <UiStatTile
              v-for="kpi in report.kpis"
              :key="kpi.label"
              :label="kpi.label"
              :icon="kpi.icon"
              :tone="kpi.tone"
              :value="formatCell(kpi.value, kpi.type)"
            />
          </div>

          <div
            class="overflow-x-auto rounded-2xl bg-default ring ring-line"
            :class="status === 'pending' ? 'opacity-60' : ''"
          >
            <table class="w-full min-w-[640px] text-[15px]">
              <thead>
                <tr class="border-b border-line">
                  <th
                    v-for="(column, index) in report.columns"
                    :key="column.key"
                    :aria-sort="ariaSort(column.key)"
                    class="p-0"
                    :class="index ? '' : 'max-md:sticky max-md:start-0 max-md:bg-default'"
                  >
                    <button
                      type="button"
                      class="flex min-h-12 w-full items-center gap-1 px-3 text-sm font-semibold text-muted hover:text-ink"
                      :class="column.align === 'right' ? 'justify-end' : 'justify-start'"
                      @click="sort(column.key, column.align)"
                    >
                      {{ column.label }}
                      <span aria-hidden="true">{{ sortKey === column.key ? (sortDir === 1 ? '↑' : '↓') : '' }}</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, index) in rows"
                  :key="index"
                  class="border-b border-muted"
                >
                  <td
                    v-for="(column, position) in report.columns"
                    :key="column.key"
                    class="px-3 py-2.5"
                    :class="[position ? '' : 'max-md:sticky max-md:start-0 max-md:max-w-40 max-md:bg-default', column.align === 'right' ? 'text-right' : '', column.strong ? 'font-bold' : '', column.strong && row.tone ? tone(String(row.tone)) : '', isDocumentNumber(row[column.key]) ? 'min-w-32 2xl:whitespace-nowrap' : '']"
                  >
                    {{ formatCell(row[column.key], column.type, row.unit as string | undefined) }}
                  </td>
                </tr>
                <tr v-if="!rows.length">
                  <td
                    :colspan="report.columns.length"
                    class="p-6 text-center text-muted"
                  >
                    Nothing in this period.
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="report.totals && rows.length">
                <tr class="border-t-2 border-ink bg-sand font-bold">
                  <td
                    v-for="(column, position) in report.columns"
                    :key="column.key"
                    class="px-3 py-2.5"
                    :class="[position ? '' : 'max-md:sticky max-md:start-0 max-md:bg-sand', column.align === 'right' ? 'text-right' : '']"
                  >
                    {{ report.totals[column.key] === undefined ? '' : formatCell(report.totals[column.key], column.type) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p class="text-sm text-muted">
            {{ report.note }}
          </p>
        </template>
      </div>
    </div>
  </AppPagePanel>
</template>
