<script setup lang="ts">
import type { TimeToday, TimeTodayPerson } from '~/types/api'

/**
 * Where everyone is today, whatever period the report below shows: how many are clocked in, on break,
 * clocked out or not in yet. A tile opens the list of its people; `select` asks for one person's records.
 */
const emit = defineEmits<{ select: [employeeId: number] }>()

const REFRESH_EVERY = 60_000
const TILES = [
  { state: 'working', label: 'Clocked in', icon: 'i-lucide-briefcase', tone: 'success' },
  { state: 'on_break', label: 'On break', icon: 'i-lucide-coffee', tone: 'warning' },
  { state: 'done', label: 'Clocked out', icon: 'i-lucide-log-out', tone: 'secondary' },
  { state: 'not_in', label: 'Not clocked in', icon: 'i-lucide-user-x', tone: 'neutral' }
] as const

const api = useApi()
const { showsSeveral } = useStores()
const { data: today, error, refresh } = useAsyncData('time-today', () => api.get<TimeToday>('/time-records/today'))

const tiles = computed(() => TILES.map(tile => ({ ...tile, people: today.value?.people.filter(({ state }) => state === tile.state) ?? [] })))
const picked = ref<TimeTodayPerson['state'] | null>(null)
const open = useOpenWhile(picked)
const list = computed(() => tiles.value.find(({ state }) => state === picked.value))

// People clock in while this page stays open on the counter.
const visibility = useDocumentVisibility()
useIntervalFn(() => {
  if (visibility.value === 'visible') refresh()
}, REFRESH_EVERY)
watch(visibility, (now) => {
  if (now === 'visible') refresh()
})

/** "Since 8:02 AM · Antipolo" */
function line(person: TimeTodayPerson): string {
  return showsSeveral.value && person.store ? `${times(person)} · ${person.store}` : times(person)
}

function times(person: TimeTodayPerson): string {
  switch (person.state) {
    case 'working': return person.since === person.first_in ? `Since ${clockTime(person.since)}` : `In ${clockTime(person.first_in)}, working since ${clockTime(person.since)}`
    case 'on_break': return `In ${clockTime(person.first_in)}, on break since ${clockTime(person.since)}`
    case 'done': return person.last_out ? `${clockTime(person.first_in)} – ${clockTime(person.last_out)} · ${hours(person.hours)}` : `${clockTime(person.first_in)} – no time out`
    default: return 'No time in today'
  }
}

function showRecords(person: TimeTodayPerson) {
  picked.value = null
  emit('select', person.id)
}

defineExpose({ refresh })
</script>

<template>
  <section
    class="flex flex-col gap-3"
    aria-labelledby="time-today"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2
        id="time-today"
        class="font-display text-xl font-bold"
      >
        Today{{ today ? `, ${storeToday(today.server_time)}` : '' }}
      </h2>
      <span
        v-if="today"
        class="text-sm text-muted"
      >{{ today.people.length }} {{ today.people.length === 1 ? 'employee' : 'employees' }} · updated {{ clockTime(today.server_time) }}</span>
    </div>

    <UEmpty
      v-if="error && !today"
      icon="i-lucide-cloud-off"
      title="Today could not be loaded"
      description="Check the connection and try again."
      :actions="[{ label: 'Try again', color: 'neutral', variant: 'outline', onClick: () => { refresh() } }]"
    />
    <div
      v-else
      class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
    >
      <template v-if="today">
        <!-- The label's button covers the whole tile. -->
        <div
          v-for="tile in tiles"
          :key="tile.state"
          class="relative flex min-w-0 flex-col gap-1 rounded-2xl bg-default p-4 ring ring-line"
          :class="{ 'hover:ring-secondary-500': tile.people.length }"
        >
          <span class="mb-1 flex gap-2.5 max-sm:flex-col sm:items-center">
            <UiStatIcon
              :name="tile.icon"
              :tone="tile.tone"
            />
            <button
              v-if="tile.people.length"
              type="button"
              class="text-start text-[15px] font-semibold text-muted outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-secondary-500"
              @click="picked = tile.state"
            >
              {{ tile.label }}
            </button>
            <span
              v-else
              class="text-[15px] font-semibold text-muted"
            >{{ tile.label }}</span>
          </span>
          <span class="font-display text-3xl font-extrabold">{{ tile.people.length }}</span>
          <span class="truncate text-sm text-muted">{{ tile.people.map(({ name }) => name).join(', ') || 'Nobody' }}</span>
        </div>
      </template>
      <template v-else>
        <USkeleton
          v-for="tile in TILES"
          :key="tile.state"
          class="h-40 rounded-2xl sm:h-34"
        />
      </template>
    </div>

    <USlideover
      v-model:open="open"
      :title="list?.label"
      :description="today ? storeToday(today.server_time) : undefined"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-concrete' }"
    >
      <template #body>
        <ul class="flex flex-col gap-2">
          <li
            v-for="person in list?.people"
            :key="person.id"
            class="flex items-center gap-3 rounded-2xl bg-default p-4 ring ring-line"
          >
            <UAvatar
              :text="person.initials"
              size="lg"
              class="bg-secondary-100 font-bold text-secondary-500 max-sm:hidden"
            />
            <div class="flex min-w-0 flex-1 flex-col">
              <span class="font-semibold">{{ person.name }}</span>
              <span
                class="text-sm"
                :class="person.state === 'done' && !person.last_out ? 'text-error' : 'text-muted'"
              >{{ line(person) }}</span>
              <NuxtLink
                v-if="person.mobile"
                :to="`tel:${person.mobile}`"
                external
                class="inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-secondary-500 underline underline-offset-4"
              >
                <UIcon
                  name="i-lucide-phone"
                  class="size-4"
                />
                {{ mobileNumber(person.mobile) }}
              </NuxtLink>
            </div>
            <UButton
              label="Records"
              color="neutral"
              variant="outline"
              :aria-label="`Records of ${person.name}`"
              @click="showRecords(person)"
            />
          </li>
        </ul>
        <p
          v-if="!list?.people.length"
          class="text-muted"
        >
          Nobody
        </p>
      </template>
    </USlideover>
  </section>
</template>
