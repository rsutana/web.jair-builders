<script setup lang="ts">
/**
 * What a slide panel shows until its record arrives (`useRecordPanel()`): headed sections of fields for a
 * form, or a badge, buttons, lines and a total for a document.
 */
withDefaults(defineProps<{ look?: 'form' | 'detail', sections?: number }>(), { look: 'form', sections: 2 })

const NAMES = ['w-44', 'w-56', 'w-36', 'w-48']
</script>

<template>
  <div data-panel-skeleton>
    <span
      class="sr-only"
      role="status"
    >Loading</span>
    <div
      v-if="look === 'form'"
      aria-hidden="true"
      class="flex flex-col gap-7"
    >
      <div
        v-for="section in sections"
        :key="section"
        class="flex flex-col gap-2"
      >
        <USkeleton class="h-6 w-28" />
        <div class="grid grid-cols-2 gap-x-3 gap-y-5 rounded-xl bg-concrete p-3 ring ring-line sm:p-4">
          <div
            v-for="field in 4"
            :key="field"
            class="flex flex-col gap-2"
            :class="field === 3 ? 'col-span-2' : field === 4 ? 'col-span-2 sm:col-span-1' : ''"
          >
            <USkeleton class="h-4 w-20" />
            <USkeleton class="h-12 w-full" />
          </div>
        </div>
      </div>
    </div>
    <div
      v-else
      aria-hidden="true"
      class="flex flex-col gap-5"
    >
      <div class="flex items-center gap-3">
        <USkeleton class="h-7 w-24" />
        <USkeleton class="h-4 w-48 max-w-full" />
      </div>
      <div class="flex gap-2">
        <USkeleton class="h-12 w-32" />
        <USkeleton class="h-12 w-28" />
      </div>
      <div class="flex flex-col divide-y divide-line">
        <div
          v-for="line in 4"
          :key="line"
          class="flex items-center justify-between gap-4 py-3.5"
        >
          <div class="flex min-w-0 flex-1 flex-col gap-2">
            <USkeleton
              class="h-4 max-w-full"
              :class="NAMES[line % NAMES.length]"
            />
            <USkeleton class="h-3 w-24" />
          </div>
          <USkeleton class="h-4 w-16 shrink-0" />
        </div>
      </div>
      <USkeleton class="ms-auto h-6 w-40" />
    </div>
  </div>
</template>
