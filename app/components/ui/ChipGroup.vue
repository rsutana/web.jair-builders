<script setup lang="ts" generic="T extends string | number | boolean">
export interface ChipOption<V> {
  value: V
  label: string
  sub?: string
  count?: number
  disabled?: boolean
}

withDefaults(defineProps<{
  options: ChipOption<T>[]
  label?: string
  /** Pills for filters; tiles for choices with a sub-line (reasons, methods). */
  look?: 'pill' | 'tile'
  columns?: number
}>(), { look: 'pill', columns: 2 })

const model = defineModel<T | null>()
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    :class="look === 'pill' ? 'flex flex-wrap gap-2' : 'grid gap-2'"
    :style="look === 'tile' ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      :aria-pressed="model === option.value"
      :disabled="option.disabled"
      class="text-left font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      :class="[
        look === 'pill'
          ? 'inline-flex h-12 items-center gap-2 rounded-full border px-4.5 text-[15px]'
          : 'flex min-h-14 flex-col justify-center rounded-xl border-2 px-3.5 py-2 text-[15px]',
        model === option.value
          ? (look === 'pill' ? 'border-secondary-500 bg-secondary-500 text-white' : 'border-secondary-500 bg-secondary-100 text-ink')
          : 'border-line bg-default text-ink hover:bg-sand'
      ]"
      @click="model = option.value"
    >
      <span class="flex items-center gap-2">
        {{ option.label }}
        <span
          v-if="option.count !== undefined"
          class="rounded-full px-2 text-xs font-bold"
          :class="model === option.value ? 'bg-default/20' : 'bg-sand'"
        >{{ option.count }}</span>
      </span>
      <span
        v-if="option.sub"
        class="text-sm font-normal text-muted"
      >{{ option.sub }}</span>
    </button>
  </div>
</template>
