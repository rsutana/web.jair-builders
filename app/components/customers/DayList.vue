<script setup lang="ts">
export interface DayListRow {
  at: string | null
  number: string
  /** Under the number: how it was paid, when it is due. */
  label: string
  amount: number
  look?: 'credit' | 'settled' | 'voided'
  /** Under the amount, only when it needs saying. */
  note?: { text: string, tone: 'success' | 'warning' | 'error' }
}

/** Documents of a customer in one card, under a heading per day and with a line between months. Rows come in the order they are shown. */
const props = defineProps<{ rows: DayListRow[] }>()
const groups = computed(() => groupByDay(props.rows))

const LOOKS = { credit: 'text-success', settled: 'text-muted', voided: 'text-muted line-through' }
const TONES = { success: 'text-success', warning: 'text-warning', error: 'text-error' }
</script>

<template>
  <div class="flex flex-col gap-5 rounded-xl bg-default p-3 ring ring-line sm:p-4">
    <section
      v-for="group in groups"
      :key="group.day"
      class="flex flex-col gap-2.5"
      :class="group.startsMonth ? 'border-t border-line pt-5' : ''"
    >
      <h4 class="text-sm font-medium tracking-wide uppercase">
        {{ group.day ? dayHeading(group.day) : 'No date' }}
      </h4>
      <ul class="flex flex-col gap-3">
        <li
          v-for="row in group.entries"
          :key="row.number"
          class="flex items-baseline gap-2 sm:gap-3"
        >
          <time
            :datetime="row.at ?? undefined"
            class="w-17 shrink-0 whitespace-nowrap text-sm text-muted"
          >{{ clockTime(row.at) }}</time>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-[15px] font-medium">{{ row.number }}</span>
            <span class="text-sm wrap-break-word text-muted">{{ row.label }}</span>
          </span>
          <span class="flex shrink-0 flex-col items-end">
            <span
              class="text-[15px] font-semibold"
              :class="row.look ? LOOKS[row.look] : ''"
            >{{ peso(row.amount) }}</span>
            <span
              v-if="row.note"
              class="text-sm"
              :class="TONES[row.note.tone]"
            >{{ row.note.text }}</span>
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>
