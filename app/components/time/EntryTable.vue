<script setup lang="ts">
import type { TimeEntry } from '~/types/api'

/**
 * Time entries grouped by day. A table from md up, one card per day on phones, so nothing scrolls sideways.
 * `selectable`: rows open their details.
 */
const props = defineProps<{ entries: TimeEntry[], hasEmployee?: boolean, selectable?: boolean }>()
const emit = defineEmits<{ select: [entry: TimeEntry] }>()

const { find } = useLookups()
const { showsSeveral } = useStores()
const isSmall = useMediaQuery('(max-width: 767px)')
const groups = computed(() => groupTimeEntries(props.entries))

function select(entry: TimeEntry) {
  if (props.selectable) emit('select', entry)
}

const rowClass = computed(() => props.selectable ? 'group/row cursor-pointer transition-colors hover:bg-secondary-50 active:bg-secondary-100' : '')

function typeColor(entry: TimeEntry) {
  return find('time-entry-types', entry.type)?.tone ?? 'neutral'
}
</script>

<template>
  <div
    v-if="isSmall"
    class="flex flex-col gap-3"
  >
    <section
      v-for="group in groups"
      :key="group.key"
      class="overflow-hidden rounded-2xl bg-default ring ring-line"
    >
      <h3 class="flex flex-wrap items-baseline justify-between gap-x-3 bg-secondary-50 px-4 py-2.5 font-semibold">
        <span>{{ calendarDay(group.date) }} <span class="font-normal text-muted">{{ calendarDay(group.date, 'weekday') }}</span></span>
        <span v-if="hasEmployee">{{ group.employee?.name }}</span>
      </h3>
      <component
        :is="selectable ? 'button' : 'div'"
        v-for="entry in group.entries"
        :key="entry.id"
        :type="selectable ? 'button' : undefined"
        class="flex w-full items-center gap-3 border-t border-muted px-4 py-3 text-left"
        :class="rowClass"
        @click="select(entry)"
      >
        <span class="flex min-w-0 flex-1 flex-col gap-1">
          <span class="flex flex-wrap items-center gap-x-2 gap-y-1">{{ clockTime(entry.started_at) }} <span aria-hidden="true">–</span> <TimeEntryStatus :entry="entry" /></span>
          <span
            v-if="showsSeveral && entry.store"
            class="text-sm text-muted"
          >{{ entry.store }}</span>
          <span
            v-if="entry.correction"
            class="text-sm text-muted"
          >Corrected by {{ entry.correction.by }}: {{ entry.correction.reason }}</span>
        </span>
        <span class="flex flex-col items-end gap-1">
          <span
            class="font-semibold"
            :class="entry.is_counted ? '' : 'text-muted'"
          >{{ entry.hours === null ? '—' : entry.hours.toFixed(2) }}</span>
          <UBadge
            :label="entry.type_label"
            :color="typeColor(entry)"
            variant="soft"
          />
        </span>
        <UIcon
          v-if="selectable"
          name="i-lucide-chevron-right"
          class="size-5 shrink-0 text-dimmed"
        />
      </component>
    </section>
  </div>

  <div
    v-else
    class="overflow-hidden rounded-2xl bg-default ring ring-line"
  >
    <table class="w-full text-[15px]">
      <thead>
        <tr class="border-b border-line text-left text-sm text-muted *:px-3 *:py-3 *:font-semibold *:first:ps-4">
          <th scope="col">
            Date
          </th>
          <th
            scope="col"
            class="max-lg:hidden"
          >
            Day
          </th>
          <th
            v-if="hasEmployee"
            scope="col"
          >
            Employee
          </th>
          <th scope="col">
            Time in
          </th>
          <th scope="col">
            Time out
          </th>
          <th
            scope="col"
            class="text-right"
          >
            Hours
          </th>
          <th scope="col">
            Type
          </th>
          <th
            scope="col"
            class="max-xl:hidden"
          >
            Last updated
          </th>
          <th
            v-if="selectable"
            scope="col"
            class="w-px"
          >
            <span class="sr-only">Open</span>
          </th>
        </tr>
      </thead>
      <!-- One tbody per day: the date is the heading of its rows. -->
      <tbody
        v-for="group in groups"
        :key="group.key"
        class="border-b border-line last:border-b-0"
      >
        <tr
          v-for="(entry, index) in group.entries"
          :key="entry.id"
          class="[&:not(:first-child)>td:not([rowspan])]:border-t [&:not(:first-child)>td:not([rowspan])]:border-muted"
          :class="rowClass"
          @click="select(entry)"
        >
          <template v-if="index === 0">
            <th
              scope="rowgroup"
              :rowspan="group.entries.length"
              class="cursor-default bg-secondary-50 py-3.5 ps-4 pe-3 text-left align-top font-semibold"
              @click.stop
            >
              {{ calendarDay(group.date) }}
            </th>
            <td
              :rowspan="group.entries.length"
              class="cursor-default bg-secondary-50 px-3 py-3.5 align-top text-muted max-lg:hidden"
              @click.stop
            >
              {{ calendarDay(group.date, 'weekday') }}
            </td>
            <td
              v-if="hasEmployee"
              :rowspan="group.entries.length"
              class="cursor-default bg-secondary-50 px-3 py-3.5 align-top font-semibold"
              @click.stop
            >
              {{ group.employee?.name }}
            </td>
          </template>
          <td class="px-3 py-3.5 whitespace-nowrap">
            {{ clockTime(entry.started_at) }}
            <span
              v-if="showsSeveral && entry.store"
              class="block text-sm text-muted"
            >{{ entry.store }}</span>
          </td>
          <td class="px-3 py-3.5">
            <TimeEntryStatus :entry="entry" />
          </td>
          <td
            class="px-3 py-3.5 text-right font-semibold"
            :class="entry.is_counted ? '' : 'text-muted'"
          >
            {{ entry.hours === null ? '—' : entry.hours.toFixed(2) }}
          </td>
          <td class="px-3 py-3.5">
            <UBadge
              :label="entry.type_label"
              :color="typeColor(entry)"
              variant="soft"
            />
            <div
              v-if="entry.correction"
              class="mt-1 text-sm text-muted"
            >
              Corrected by {{ entry.correction.by }}: {{ entry.correction.reason }}
            </div>
          </td>
          <td
            class="px-3 py-3.5 text-muted max-xl:hidden"
          >
            {{ clockDateTime(entry.updated_at) }}
          </td>
          <td
            v-if="selectable"
            class="py-1 pe-2"
          >
            <UButton
              icon="i-lucide-chevron-right"
              color="neutral"
              variant="ghost"
              :aria-label="`Open ${entry.type_label}, ${clockDateTime(entry.started_at)}`"
              @click.stop="select(entry)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
