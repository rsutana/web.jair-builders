<script setup lang="ts">
import type { Report, ReportLibraryItem } from '~/types/api'
import { formatCell } from '~/utils/report-format'

definePageMeta({ permission: 'view-reports' })

type Period = 'today' | 'week' | 'mtd' | 'last-month'

const route = useRoute()
const api = useApi()
const period = ref<Period>('week')
const sortKey = ref<string | null>(null)
const sortDir = ref<1 | -1>(1)

const { data: library } = await useAsyncData('report-library', () => api.get<ReportLibraryItem[]>('/reports'))
const { data: report, status, error } = await useAsyncData(() => `report-${route.params.report}-${period.value}`, () => api.get<Report>(`/reports/${route.params.report}`, { period: period.value }), { watch: [period, () => route.params.report] })

watch(() => route.params.report, () => {
  sortKey.value = null
})

const groups = computed(() => {
  const byGroup = new Map<string, ReportLibraryItem[]>()
  for (const item of library.value ?? []) {
    byGroup.set(item.group, [...(byGroup.get(item.group) ?? []), item])
  }

  return [...byGroup.entries()]
})

const periods = [
  { value: 'today' as const, label: 'Today' },
  { value: 'week' as const, label: 'Last 7 days' },
  { value: 'mtd' as const, label: 'Month to date' },
  { value: 'last-month' as const, label: 'Last month' }
]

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
  window.open(api.url(`/reports/${route.params.report}`, { period: period.value, format: 'csv' }), '_blank')
}

function printIt() {
  window.print()
}
</script>

<template>
  <AppPagePanel :title="report?.title ?? 'Reports'">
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

    <div class="grid gap-5 lg:grid-cols-[240px_1fr]">
      <nav
        aria-label="Report library"
        class="flex flex-col gap-4 print:hidden"
      >
        <div
          v-for="[group, items] in groups"
          :key="group"
          class="flex flex-col gap-1"
        >
          <span class="px-3 text-xs font-bold tracking-wide text-muted uppercase">{{ group }}</span>
          <NuxtLink
            v-for="item in items"
            :key="item.key"
            :to="`/reports/${item.key}`"
            class="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold"
            :class="route.params.report === item.key ? 'bg-secondary-500 text-white' : 'text-ink hover:bg-sand'"
            :aria-current="route.params.report === item.key ? 'page' : undefined"
          >
            <UIcon
              :name="item.icon"
              class="size-5 shrink-0"
              :class="route.params.report === item.key ? 'text-white' : 'text-secondary-500'"
            />
            {{ item.title }}
          </NuxtLink>
        </div>
      </nav>

      <div class="flex min-w-0 flex-col gap-4">
        <UAlert
          v-if="error"
          color="error"
          variant="soft"
          :title="error.message"
        />
        <template v-if="report">
          <div class="flex flex-wrap items-center gap-3">
            <p class="flex-1 text-muted">
              {{ report.description }}
            </p>
            <UiChipGroup
              v-if="report.periodic"
              v-model="period"
              :options="periods"
              label="Period"
              class="print:hidden"
            />
            <span
              v-else
              class="text-sm font-semibold text-muted"
            >{{ report.period_label }}</span>
          </div>
          <span
            v-if="report.periodic"
            class="-mt-2 text-sm text-muted"
          >{{ report.period_label }}</span>

          <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div
              v-for="kpi in report.kpis"
              :key="kpi.label"
              class="rounded-2xl bg-default p-4 ring ring-line"
            >
              <div class="text-sm font-semibold text-muted">
                {{ kpi.label }}
              </div>
              <div
                class="font-display text-2xl font-extrabold"
                :class="tone(kpi.tone)"
              >
                {{ formatCell(kpi.value, kpi.type) }}
              </div>
            </div>
          </div>

          <div
            class="overflow-x-auto rounded-2xl bg-default ring ring-line"
            :class="status === 'pending' ? 'opacity-60' : ''"
          >
            <table class="w-full min-w-[640px] text-[15px]">
              <thead>
                <tr class="border-b border-line">
                  <th
                    v-for="column in report.columns"
                    :key="column.key"
                    :aria-sort="ariaSort(column.key)"
                    class="p-0"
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
                    v-for="column in report.columns"
                    :key="column.key"
                    class="px-3 py-2.5"
                    :class="[column.align === 'right' ? 'text-right' : '', column.strong ? 'font-bold' : '', column.strong && row.tone ? tone(String(row.tone)) : '']"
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
                    v-for="column in report.columns"
                    :key="column.key"
                    class="px-3 py-2.5"
                    :class="column.align === 'right' ? 'text-right' : ''"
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
