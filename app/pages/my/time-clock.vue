<script setup lang="ts">
import type { TimePunchType } from '~/types/api'

definePageMeta({ permission: 'use-time-clock' })

const toast = useToast()
const { find, label } = useLookups()
const { status, loadError, refresh, punch } = useTimeClock(useFreshLocation().locate)
const { busy, run } = useAction()
const report = useTemplateRef<{ refresh: () => Promise<void> }>('report')
const { openStores } = useStores()
/** People who work in several stores say where, starting from the last one. */
const lastStore = useLocalStorage<number | null>('time-clock-store', null, { serializer: { read: Number, write: String } })
const storeOptions = computed(() => openStores.value.map(({ id, name }) => ({ value: id, label: name, icon: 'i-lucide-store', tone: 'secondary' as const })))
const workStore = ref(openStores.value.find(({ id }) => id === lastStore.value)?.id ?? null)
const asksStore = computed(() => openStores.value.length > 1 && status.value?.state === 'out')
const tapped = ref<TimePunchType | null>(null)
const confirmOpen = ref(false)

const TITLES = {
  out: 'Not timed in',
  working: 'Working',
  on_break: 'On break'
} as const

/** Time out ends the shift, so it asks first. */
function tap(type: TimePunchType) {
  if (type === 'time_out') {
    confirmOpen.value = true
  } else {
    record(type)
  }
}

async function record(type: TimePunchType) {
  tapped.value = type
  const result = await run(() => punch(type, type === 'time_in' && asksStore.value ? workStore.value ?? undefined : undefined))
  tapped.value = null
  confirmOpen.value = false
  if (result) {
    lastStore.value = result.store?.id ?? lastStore.value
    toast.add({ title: `${label('time-punch-types', type)} at ${clockTime(result.server_time)}`, color: 'success', icon: 'i-lucide-check' })
  }
  report.value?.refresh()
}
</script>

<template>
  <AppPagePanel title="Time Clock">
    <section class="flex flex-col gap-4 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
      <template v-if="status">
        <div
          v-if="asksStore"
          class="flex flex-col gap-2"
        >
          <span class="font-semibold">Which store are you in?</span>
          <UiChipGroup
            v-model="workStore"
            :options="storeOptions"
            look="tile"
            label="Which store are you in?"
          />
        </div>
        <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex items-center gap-4">
            <TimeClockScene :state="status.state" />
            <div
              class="flex flex-col"
              aria-live="polite"
            >
              <span class="font-display text-2xl font-bold">{{ TITLES[status.state] }}</span>
              <span class="text-muted">{{ status.since ? `Since ${clockTime(status.since)}` : storeToday(status.server_time) }}<template v-if="openStores.length > 1 && status.store"> · {{ status.store.name }}</template></span>
            </div>
          </div>
          <div class="flex gap-3 lg:*:min-w-48">
            <UButton
              v-for="type in status.actions"
              :key="type"
              :label="label('time-punch-types', type)"
              :icon="find('time-punch-types', type)?.icon ?? undefined"
              :color="type === 'time_out' ? 'error' : type === 'break_start' ? 'neutral' : 'primary'"
              :variant="type === 'break_start' ? 'outline' : 'solid'"
              size="xl"
              class="h-16 flex-1 text-lg"
              :loading="tapped === type"
              :disabled="busy || (asksStore && !workStore)"
              @click="tap(type)"
            />
          </div>
        </div>
        <p class="flex gap-2 text-sm text-muted">
          <UIcon
            name="i-lucide-map-pin"
            class="mt-0.5 size-4 shrink-0"
          />
          Each tap saves your location, phone and IP address. Location must be on.
        </p>
      </template>
      <UiLoadError
        v-else-if="loadError"
        title="The time clock could not be loaded"
        naked
        @retry="refresh()"
      />
      <div
        v-else
        class="flex min-h-40 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <span class="sr-only">Loading</span>
        <div
          aria-hidden="true"
          class="flex items-center gap-4"
        >
          <USkeleton class="size-28 shrink-0 rounded-2xl" />
          <div class="flex flex-col gap-2">
            <USkeleton class="h-6 w-36" />
            <USkeleton class="h-4 w-24" />
          </div>
        </div>
        <USkeleton
          aria-hidden="true"
          class="h-16 lg:w-48"
        />
      </div>
    </section>

    <TimeEntryReport
      ref="report"
      path="/time-clock/entries"
    />

    <UModal
      v-model:open="confirmOpen"
      title="Time out now?"
      description="This ends your shift. For a break, use Break instead."
      :dismissible="!busy"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Not yet"
            color="neutral"
            variant="outline"
            size="xl"
            :disabled="busy"
            @click="confirmOpen = false"
          />
          <UButton
            label="Time out"
            icon="i-lucide-log-out"
            color="error"
            size="xl"
            :loading="busy"
            @click="record('time_out')"
          />
        </div>
      </template>
    </UModal>
  </AppPagePanel>
</template>
