<script setup lang="ts">
import type { TimeEntry, TimeEntryList } from '~/types/api'

definePageMeta({ permission: 'manage-time-records' })

const route = useRoute()
const report = useTemplateRef<{ refresh: () => Promise<void> }>('report')
const board = useTemplateRef<{ refresh: () => Promise<void> }>('board')
const { row: opened, record: selected, isOpen, open, close } = useRecordPanel<TimeEntry, TimeEntry>(id => `/time-records/${id}`)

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

function onSaved() {
  close()
  report.value?.refresh()
  board.value?.refresh()
}
</script>

<template>
  <AppPagePanel title="Time records">
    <TimeTodayBoard
      ref="board"
      @select="(id: number) => filter({ employee: String(id), missing: undefined })"
    />

    <TimeEntryReport
      ref="report"
      path="/time-records"
      :query="query"
      :empty="isMissing ? { title: 'No missing time-outs', description: 'Every shift on these days was timed out.' } : undefined"
      has-employee
      selectable
      @select="(entry: TimeEntry) => open(entry)"
    >
      <template #filters="{ meta }">
        <USelect
          :model-value="employee"
          :items="employeeItems(meta)"
          icon="i-lucide-user"
          aria-label="Employee"
          class="w-full sm:w-56"
          @update:model-value="(id: number) => filter({ employee: id ? String(id) : undefined })"
        />
      </template>
      <!-- Only there when something needs correcting. -->
      <template #notice="{ meta }">
        <UButton
          v-if="isMissing || meta.missing_count"
          :label="isMissing ? 'Without time out' : `${meta.missing_count} without time out`"
          icon="i-lucide-triangle-alert"
          :trailing-icon="isMissing ? 'i-lucide-x' : undefined"
          :color="isMissing ? 'secondary' : 'error'"
          :variant="isMissing ? 'solid' : 'soft'"
          :aria-pressed="isMissing"
          class="sm:ms-auto"
          @click="filter({ missing: isMissing ? undefined : '1' })"
        />
      </template>
    </TimeEntryReport>

    <USlideover
      v-model:open="isOpen"
      :title="opened?.employee?.name"
      :description="opened ? `${opened.type_label}, ${calendarDay(opened.work_date)}` : undefined"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-default' }"
    >
      <template #body>
        <TimeRecordPanel
          v-if="selected"
          :key="selected.id"
          :entry="selected"
          @saved="onSaved"
        />
        <UiPanelSkeleton v-else />
      </template>
    </USlideover>
  </AppPagePanel>
</template>
