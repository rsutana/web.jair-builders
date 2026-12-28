<script setup lang="ts" generic="T">
import type { TableColumn } from '@nuxt/ui'

/**
 * Placeholder rows while a `UTable` has nothing to show yet, for its `#body-top` slot. Give it the columns of
 * the table: hidden ones stay hidden, so the bars stand below their headings on every width.
 */
withDefaults(defineProps<{
  columns: TableColumn<T>[]
  rows?: number
  /** Side padding of the cells, as in the `ui.td` of the table. */
  cell?: string
}>(), { rows: 8, cell: 'px-2 first:ps-4' })

/** Names differ in length; the same ones again after a few rows. Short enough that no column is pushed out of the table. */
const NAMES = ['w-32 md:w-48', 'w-24 md:w-36', 'w-32 md:w-52', 'w-28 md:w-40', 'w-28 md:w-44']

function idOf(column: TableColumn<T>): string {
  return column.id ?? ('accessorKey' in column ? String(column.accessorKey) : '')
}

function classOf(column: TableColumn<T>): string {
  const td = column.meta?.class?.td

  return typeof td === 'string' ? td : ''
}

/** Numbers have a header that puts itself at the right, text columns a plain one. */
function isNumber(column: TableColumn<T>): boolean {
  return typeof column.header === 'function'
}
</script>

<template>
  <tr
    v-for="row in rows"
    :key="row"
    data-skeleton
  >
    <td
      v-for="(column, index) in columns"
      :key="idOf(column)"
      class="h-16"
      :class="[cell, classOf(column)]"
    >
      <span
        v-if="row === 1 && index === 0"
        class="sr-only"
      >Loading</span>
      <div
        v-if="idOf(column) !== 'open'"
        aria-hidden="true"
        class="flex flex-col gap-2"
        :class="{ 'items-end': index && isNumber(column) }"
      >
        <template v-if="column.meta === mainColumn || !index">
          <USkeleton
            class="h-4 max-w-full"
            :class="column.meta === mainColumn ? NAMES[row % NAMES.length] : 'w-24'"
          />
          <USkeleton class="h-3 w-20 max-w-full" />
        </template>
        <USkeleton
          v-else-if="idOf(column) === 'actions'"
          class="size-11"
        />
        <USkeleton
          v-else
          class="h-4 w-14 max-w-full md:w-20"
        />
      </div>
    </td>
  </tr>
</template>
