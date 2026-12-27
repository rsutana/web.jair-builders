<script setup lang="ts">
import { getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date'
import type { ButtonProps } from '@nuxt/ui'
import type { DayRange } from '~/utils/format'

/**
 * "Custom range" pill, for the end of a row of period pills (slot of `UiChipGroup`): opens a calendar, then
 * shows the picked days itself. First and last day are picked in one calendar: two months side by side, or one in a drawer on phones. Nothing
 * changes before Done; Clear then Done gives `undefined`. `maxDays` is the longest range the API takes.
 */
const props = defineProps<{ label?: string, maxDays?: number }>()
const model = defineModel<DayRange>()

/** Only the first and the last day are filled circles; the days between them sit on the band. */
const DAY = 'mx-0 size-10 md:mx-0.5 md:size-11 data-highlighted:not-data-selected:bg-transparent data-selected:not-data-selection-start:not-data-selection-end:bg-transparent data-selected:not-data-selection-start:not-data-selection-end:text-default'
/** The band behind the days, from the middle of the first day to the middle of the last, rounded where a week ends. */
const BAND = 'flex justify-center before:absolute before:inset-x-0 before:inset-y-0.5 first:before:rounded-s-full last:before:rounded-e-full'
const PICKED_BAND = 'has-data-selected:before:bg-secondary-100 has-data-selection-start:before:start-1/2 has-data-selection-end:before:end-1/2'
/** Between the two clicks: around the day under the pointer too, which has no circle and may be before the first click. */
const PREVIEW_BAND = 'has-data-highlighted:before:bg-secondary-100 has-data-highlighted-start:before:rounded-s-full has-data-highlighted-end:before:rounded-e-full has-[[data-highlighted-start][data-selected]]:before:start-1/2 has-[[data-highlighted-end][data-selected]]:before:end-1/2'

const NOTHING = { start: undefined, end: undefined }

const [DefinePicker, ReusePicker] = createReusableTemplate()

const open = ref(false)
const isSmall = useMediaQuery('(max-width: 767px)')
/** What is picked so far: no `end` between the two clicks. */
const draft = shallowRef<{ start: DateValue | undefined, end: DateValue | undefined }>(NOTHING)
/** The month on the left. */
const month = shallowRef<DateValue>(today(getLocalTimeZone()))

watch(open, (isOpen) => {
  if (!isOpen) return
  const start = model.value ? parseDate(model.value.from) : undefined
  const end = model.value ? parseDate(model.value.to) : undefined
  draft.value = { start, end }
  month.value = firstMonth(start, end ?? today(getLocalTimeZone()))
})

/** Reports look back, so a range inside one month opens with the month before it on the left. */
function firstMonth(start: DateValue | undefined, end: DateValue) {
  if (isSmall.value) return end

  return start && start.compare(end.set({ day: 1 })) < 0 ? start : end.subtract({ months: 1 })
}

const range = computed<DayRange | undefined>(() => {
  const { start, end } = draft.value

  return start && end ? { from: start.toString(), to: end.toString() } : undefined
})
const isHalfPicked = computed(() => !!draft.value.start && !draft.value.end)
const hint = computed(() => {
  if (isHalfPicked.value) return 'Now pick the last day (the same day again for one day)'

  return range.value ? dayRange(range.value) : 'Pick the first day'
})

/**
 * The calendar has one heading for both months: "November - December 2026", or "December 2026 - January 2027".
 * Taken apart rather than counted from `month`, which can also be the month on the right.
 */
function monthTitles(heading: string) {
  const titles = heading.split(' - ')
  const year = heading.slice(-4)

  return titles.map(title => /\d{4}$/.test(title) ? title : `${title} ${year}`)
}

/** Not the calendar's own `maximumDays`: that one highlights every day still allowed instead of the range. */
function isTooFar(day: DateValue) {
  const { start } = draft.value

  return !!props.maxDays && !!start && isHalfPicked.value && Math.abs(day.compare(start)) >= props.maxDays
}

const name = computed(() => props.label ?? 'Custom range')
const trigger = computed<ButtonProps>(() => ({
  'label': model.value ? dayRange(model.value) : name.value,
  'aria-label': model.value ? `${name.value}: ${dayRange(model.value)}` : name.value,
  'aria-pressed': !!model.value,
  'icon': 'i-lucide-calendar-search',
  'color': model.value ? 'secondary' : 'neutral',
  'variant': model.value ? 'solid' : 'outline',
  'class': 'shrink-0 rounded-full px-3 text-[15px] sm:px-4.5'
}))

function done() {
  model.value = range.value
  open.value = false
}
</script>

<template>
  <DefinePicker>
    <UCalendar
      v-model="draft"
      v-model:placeholder="month"
      range
      prevent-deselect
      color="secondary"
      :number-of-months="isSmall ? 1 : 2"
      :is-date-disabled="isTooFar"
      :view-control="false"
      :year-controls="false"
      :prev-month="{ class: 'absolute start-0 top-0' }"
      :next-month="{ class: 'absolute end-0 top-0' }"
      :ui="{
        header: 'relative',
        heading: 'flex min-h-11 items-center',
        body: 'gap-10 pt-2 sm:space-x-0',
        headCell: 'text-sm font-medium text-muted',
        gridRow: 'place-items-stretch',
        cell: ['has-data-outside-view:invisible', BAND, isHalfPicked ? PREVIEW_BAND : PICKED_BAND],
        cellTrigger: DAY
      }"
    >
      <!-- A title over each month, as wide as its days. -->
      <template #heading="{ value }">
        <span class="grid flex-1 auto-cols-fr grid-flow-col gap-10">
          <span
            v-for="title in monthTitles(value)"
            :key="title"
            class="px-11 font-display text-lg font-bold"
          >{{ title }}</span>
        </span>
      </template>
    </UCalendar>
    <div class="flex justify-end gap-2 border-t border-line pt-3">
      <UButton
        label="Clear"
        color="neutral"
        variant="ghost"
        :disabled="!draft.start"
        @click="draft = NOTHING"
      />
      <UButton
        label="Done"
        color="secondary"
        :disabled="isHalfPicked || (!range && !model)"
        @click="done"
      />
    </div>
  </DefinePicker>

  <!-- A phone has no room above or below the button for a whole month. -->
  <UDrawer
    v-if="isSmall"
    v-model:open="open"
    :title="name"
    :description="hint"
    handle-only
  >
    <UButton v-bind="trigger" />
    <template #body>
      <div class="flex flex-col gap-3">
        <ReusePicker />
      </div>
    </template>
  </UDrawer>
  <UPopover
    v-else
    v-model:open="open"
    :content="{ align: 'start', collisionPadding: 8, prioritizePosition: true }"
  >
    <UButton v-bind="trigger" />
    <template #content>
      <div class="flex flex-col gap-3 p-4">
        <p
          class="px-1 text-muted"
          aria-live="polite"
        >
          {{ hint }}
        </p>
        <ReusePicker />
      </div>
    </template>
  </UPopover>
</template>
