<script setup lang="ts">
import type { TimeEntry, TimeEntryList } from '~/types/api'

definePageMeta({ permission: 'manage-time-records' })

const route = useRoute()
const report = useTemplateRef<{ refresh: () => Promise<void> }>('report')
const selected = ref<TimeEntry | null>(null)
const open = useOpenWhile(selected)

/** Kept in the URL with the period (`?employee=5&missing=1`). */
const employee = computed(() => Number(route.query.employee) || 0)
const isMissing = computed(() => route.query.missing === '1')
const query = computed(() => ({ user_id: employee.value || undefined, is_missing: isMissing.value ? 1 : undefined }))

function filter(change: Record<string, string | undefined>) {
  return navigateTo({ path: route.path, query: { ...route.query, ...change } })
}

function employeeItems(meta: TimeEntryList['meta'] | undefined) {
  return [{ value: 0, label: 'All employees' }, ...(meta?.employees ?? []).map(({ id, name, is_active }) => ({ value: id, label: is_active ? name : `${name} (deactivated)` }))]
}

function stateOptions(meta: TimeEntryList['meta'] | undefined) {
  return [
    { value: false, label: 'All records', icon: 'i-lucide-list' },
    { value: true, label: 'No time out', icon: 'i-lucide-triangle-alert', tone: 'error' as const, count: meta?.missing_count }
  ]
}

function onSaved() {
  selected.value = null
  report.value?.refresh()
}
</script>

<template>
  <AppPagePanel title="Time records">
    <TimeEntryReport
      ref="report"
      path="/time-records"
      :query="query"
      :empty="isMissing ? { title: 'No missing time-outs', description: 'Every shift on these days was timed out.' } : undefined"
      has-employee
      selectable
      @select="(entry: TimeEntry) => { selected = entry }"
    >
      <template #filters="{ meta }">
        <div class="flex flex-wrap items-center gap-3">
          <USelect
            :model-value="employee"
            :items="employeeItems(meta)"
            icon="i-lucide-user"
            aria-label="Employee"
            class="w-full sm:w-64"
            @update:model-value="(id: number) => filter({ employee: id ? String(id) : undefined })"
          />
          <UiChipGroup
            :model-value="isMissing"
            :options="stateOptions(meta)"
            label="State"
            @update:model-value="(value: boolean | null | undefined) => filter({ missing: value ? '1' : undefined })"
          />
        </div>
      </template>
    </TimeEntryReport>

    <USlideover
      v-model:open="open"
      :title="selected?.employee?.name"
      :description="selected ? `${selected.type_label}, ${calendarDay(selected.work_date)}` : undefined"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-default' }"
    >
      <template #body>
        <TimeRecordPanel
          v-if="selected"
          :key="selected.id"
          :entry="selected"
          @saved="onSaved"
        />
      </template>
    </USlideover>
  </AppPagePanel>
</template>
