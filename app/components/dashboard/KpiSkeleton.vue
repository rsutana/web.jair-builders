<script setup lang="ts">
/** The four KPI cards of the dashboard while their figures load. */
</script>

<template>
  <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
    <span class="sr-only">Loading</span>
    <div
      v-for="card in 4"
      :key="card"
      aria-hidden="true"
      class="flex min-h-40 flex-col gap-3 rounded-2xl bg-default p-4 ring ring-line sm:min-h-36 sm:p-5"
    >
      <div class="flex gap-2.5 max-sm:flex-col sm:items-center">
        <USkeleton class="size-10 shrink-0" />
        <USkeleton class="h-4 w-24 max-w-full" />
      </div>
      <USkeleton class="h-7 w-36 max-w-full" />
      <USkeleton class="h-3 w-44 max-w-full" />
    </div>
  </div>
</template>
