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

/** Days between the first and the last: lighter than those two. */
const MIDDLE_DAY = 'data-selected:not-data-selection-start:not-data-selection-end:bg-secondary/20 data-selected:not-data-selection-start:not-data-selection-end:text-default'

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
  'icon': 'i-lucide-calendar-days',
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
      :ui="{
        headingLabel: 'font-semibold',
        headCell: 'text-sm font-semibold',
        cellTrigger: ['size-10', MIDDLE_DAY]
      }"
    />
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
