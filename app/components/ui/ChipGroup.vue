<script setup lang="ts" generic="T extends string | number | boolean">
import type { Tone } from '~/types/api'

export interface ChipOption<V> {
  value: V
  label: string
  sub?: string
  count?: number
  disabled?: boolean
  /** Iconify name: in a tinted box on tiles, before the label on pills. */
  icon?: string
  /** Color of the icon, and on tiles also of the selected state (default secondary). */
  tone?: Tone
}

const props = withDefaults(defineProps<{
  options: ChipOption<T>[]
  label?: string
  /** Pills for filters; tiles for choices (reasons, methods, types): icon box, name, one-line description. */
  look?: 'pill' | 'tile'
  columns?: number
}>(), { look: 'pill', columns: 2 })

const model = defineModel<T | null>()

/** Static class strings so Tailwind sees them: icon box idle/selected, tile selected, pill icon idle. */
const TONES: Record<Tone, { icon: string, iconOn: string, tileOn: string, pillIcon: string }> = {
  primary: { icon: 'bg-primary-100 text-primary-700', iconOn: 'bg-primary-500 text-ink', tileOn: 'border-primary-500 bg-primary-50', pillIcon: 'text-primary-700' },
  secondary: { icon: 'bg-secondary-100 text-secondary-500', iconOn: 'bg-secondary-500 text-white', tileOn: 'border-secondary-500 bg-secondary-50', pillIcon: 'text-secondary-500' },
  success: { icon: 'bg-success-50 text-success-500', iconOn: 'bg-success-500 text-white', tileOn: 'border-success-500 bg-success-50', pillIcon: 'text-success' },
  warning: { icon: 'bg-warning-50 text-warning-500', iconOn: 'bg-warning-500 text-white', tileOn: 'border-warning-500 bg-warning-50', pillIcon: 'text-warning' },
  error: { icon: 'bg-error-50 text-error-500', iconOn: 'bg-error-500 text-white', tileOn: 'border-error-500 bg-error-50', pillIcon: 'text-error' },
  neutral: { icon: 'bg-neutral-100 text-neutral-600', iconOn: 'bg-neutral-700 text-white', tileOn: 'border-neutral-500 bg-neutral-50', pillIcon: 'text-muted' }
}

/** Three or more columns stack the icon above the text; fewer put it beside. */
const stacked = computed(() => props.columns >= 3)

function tone(option: ChipOption<T>) {
  return TONES[option.tone ?? 'secondary']
}
</script>

<template>
  <div
    v-if="look === 'pill'"
    role="group"
    :aria-label="label"
    class="flex flex-wrap gap-2"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      :aria-pressed="model === option.value"
      :disabled="option.disabled"
      class="inline-flex h-12 items-center gap-2 rounded-full border px-4.5 text-left text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      :class="model === option.value ? 'border-secondary-500 bg-secondary-500 text-white' : 'border-line bg-default text-ink hover:bg-sand'"
      @click="model = option.value"
    >
      <UIcon
        v-if="option.icon"
        :name="option.icon"
        class="size-5 shrink-0"
        :class="model === option.value ? 'text-white' : tone(option).pillIcon"
      />
      {{ option.label }}
      <span
        v-if="option.count !== undefined"
        class="rounded-full px-2 text-xs font-bold"
        :class="model === option.value ? 'bg-default/20' : 'bg-sand'"
      >{{ option.count }}</span>
    </button>
  </div>

  <div
    v-else
    role="group"
    :aria-label="label"
    class="grid gap-2"
    :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      :aria-pressed="model === option.value"
      :disabled="option.disabled"
      class="flex min-h-16 rounded-xl border-2 p-3 text-left text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      :class="[
        stacked ? 'flex-col items-start gap-2' : 'items-center gap-3',
        model === option.value ? tone(option).tileOn : 'border-line bg-default hover:bg-sand'
      ]"
      @click="model = option.value"
    >
      <span
        v-if="option.icon"
        class="flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors"
        :class="model === option.value ? tone(option).iconOn : tone(option).icon"
      >
        <UIcon
          :name="option.icon"
          class="size-5"
        />
      </span>
      <span class="flex min-w-0 flex-col">
        <span class="text-[15px] leading-snug font-bold">{{ option.label }}</span>
        <span
          v-if="option.sub"
          class="text-sm leading-snug text-muted"
        >{{ option.sub }}</span>
      </span>
    </button>
  </div>
</template>
