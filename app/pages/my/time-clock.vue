<script setup lang="ts">
import type { TimePunchType } from '~/types/api'

definePageMeta({ permission: 'use-time-clock' })

const toast = useToast()
const { find, label } = useLookups()
const { status, loadError, refresh, punch } = useTimeClock(useFreshLocation().locate)
const { busy, run } = useAction()
const report = useTemplateRef<{ refresh: () => Promise<void> }>('report')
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
  const result = await run(() => punch(type))
  tapped.value = null
  confirmOpen.value = false
  if (result) {
    toast.add({ title: `${label('time-punch-types', type)} at ${clockTime(result.server_time)}`, color: 'success', icon: 'i-lucide-check' })
  }
  report.value?.refresh()
}
</script>

<template>
  <AppPagePanel title="Time Clock">
    <section class="flex flex-col gap-4 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
      <template v-if="status">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex items-center gap-4">
            <TimeClockScene :state="status.state" />
            <div
              class="flex flex-col"
              aria-live="polite"
            >
              <span class="font-display text-2xl font-bold">{{ TITLES[status.state] }}</span>
              <span class="text-muted">{{ status.since ? `Since ${clockTime(status.since)}` : storeToday(status.server_time) }}</span>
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
              :disabled="busy"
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
      <UEmpty
        v-else-if="loadError"
        icon="i-lucide-cloud-off"
        title="The time clock could not be loaded"
        description="Check the connection and try again."
        variant="naked"
        :actions="[{ label: 'Try again', color: 'neutral', variant: 'outline', onClick: () => { refresh() } }]"
      />
      <USkeleton
        v-else
        class="h-40"
      />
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
