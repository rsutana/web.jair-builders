<script setup lang="ts">
import { NuxtLink } from '#components'
import type { TimeClockDay } from '~/types/api'

definePageMeta({ permission: 'use-time-clock' })

const auth = useAuthStore()
const { status, loadError, refresh } = useTimeClock()

const firstName = computed(() => auth.user?.name.split(' ')[0] ?? '')
const now = computed(() => {
  if (!status.value) return ''
  const since = clockTime(status.value.since)

  return { out: 'not timed in', working: `working since ${since}`, on_break: `on break since ${since}` }[status.value.state]
})

/** Only today can still change, so only today opens the clock; the days before are for reading. */
function isToday(day: TimeClockDay): boolean {
  return day.date === status.value?.server_time.slice(0, 10)
}

function dayLink(day: TimeClockDay) {
  return { path: '/my/time-clock', query: { period: 'custom', from: day.date, to: day.date } }
}

function dayTimes(day: TimeClockDay): string {
  if (!day.first_in) return 'No time in'

  return `${clockTime(day.first_in)} – ${day.last_out ? clockTime(day.last_out) : day.state === 'running' ? 'now' : 'no time out'}`
}
</script>

<template>
  <AppPagePanel title="Dashboard">
    <div>
      <h2 class="font-display text-3xl font-bold sm:text-4xl">
        Welcome back, "{{ firstName }}"
      </h2>
      <p
        v-if="status"
        class="mt-1 text-muted"
      >
        {{ storeToday(status.server_time) }} · {{ now }}
      </p>
      <USkeleton
        v-else-if="!loadError"
        aria-hidden="true"
        class="mt-2 h-4 w-64 max-w-full"
      />
    </div>

    <section class="overflow-hidden rounded-2xl bg-default ring ring-line">
      <div class="flex flex-wrap items-center justify-between gap-2 p-4 sm:px-5">
        <h3 class="font-display text-xl font-bold">
          Time clock, last 7 days
        </h3>
        <UButton
          to="/my/time-clock"
          label="Open time clock"
          icon="i-lucide-clock"
          color="primary"
          class="max-sm:w-full"
        />
      </div>

      <UiLoadError
        v-if="loadError && !status"
        title="Your time could not be loaded"
        naked
        @retry="refresh()"
      />
      <UiListSkeleton
        v-else-if="!status"
        look="line"
        :rows="7"
        class="border-t border-muted px-4 *:min-h-16 sm:px-5"
      />
      <ul v-else>
        <li
          v-for="day in status.week"
          :key="day.date"
          class="border-t border-muted"
        >
          <component
            :is="isToday(day) ? NuxtLink : 'div'"
            :to="isToday(day) ? dayLink(day) : undefined"
            class="flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-5"
            :class="isToday(day)
              ? 'hover:bg-secondary-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-secondary-500 active:bg-secondary-100'
              : 'bg-muted text-muted'"
          >
            <span class="flex w-16 shrink-0 flex-col">
              <span class="font-semibold">{{ calendarDay(day.date, 'weekday') }}</span>
              <span class="text-sm text-muted">{{ calendarDay(day.date, 'short') }}</span>
            </span>
            <span class="flex min-w-0 flex-1 flex-col">
              <span :class="{ 'text-muted': day.state === 'none', 'text-error': day.state === 'missing_time_out' }">{{ dayTimes(day) }}</span>
              <span
                v-if="day.break_hours"
                class="text-sm text-muted"
              >Break {{ hours(day.break_hours) }}</span>
            </span>
            <span
              class="font-semibold whitespace-nowrap"
              :class="day.state === 'none' ? 'text-muted' : ''"
            >{{ day.state === 'none' ? '—' : hours(day.hours) }}</span>
            <!-- Keeps its room on the other days, so the hours line up. -->
            <UIcon
              name="i-lucide-chevron-right"
              class="size-5 shrink-0 text-dimmed"
              :class="isToday(day) ? '' : 'invisible'"
            />
          </component>
        </li>
      </ul>
    </section>
  </AppPagePanel>
</template>
