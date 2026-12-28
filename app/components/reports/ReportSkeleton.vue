<script setup lang="ts">
/** A report while it loads: description, period pills, KPI tiles and table. Its columns are not known yet. */
</script>

<template>
  <div class="flex flex-col gap-4">
    <span class="sr-only">Loading</span>
    <div
      aria-hidden="true"
      class="flex flex-col gap-4"
    >
      <USkeleton class="h-4 w-96 max-w-full" />
      <div class="flex gap-2 overflow-hidden">
        <USkeleton
          v-for="pill in 5"
          :key="pill"
          class="h-12 w-36 shrink-0"
        />
      </div>
      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div
          v-for="tile in 4"
          :key="tile"
          class="flex min-h-26 flex-col gap-3 rounded-2xl bg-default p-4 ring ring-line"
        >
          <div class="flex items-center gap-2.5">
            <USkeleton class="size-10 shrink-0" />
            <USkeleton class="h-4 w-20" />
          </div>
          <USkeleton class="h-6 w-28 max-w-full" />
        </div>
      </div>
    </div>
    <div
      aria-hidden="true"
      class="overflow-hidden rounded-2xl bg-default px-3 ring ring-line"
    >
      <div
        v-for="row in 9"
        :key="row"
        class="flex min-h-12 items-center gap-6 border-b border-muted last:border-b-0"
      >
        <USkeleton
          class="h-4"
          :class="row % 2 ? 'w-40' : 'w-52'"
        />
        <USkeleton
          v-for="cell in 3"
          :key="cell"
          class="h-4 w-20"
          :class="cell === 1 ? 'ms-auto' : 'max-md:hidden'"
        />
      </div>
    </div>
  </div>
</template>
