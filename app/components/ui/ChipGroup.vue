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
  /**
   * Pills for filters; tiles for choices (reasons, methods, types): icon box, name, one-line description;
   * cards for a filter people find by picture (POS categories): round icon, name and `sub` centred, equal widths.
   */
  look?: 'pill' | 'tile' | 'card'
  columns?: number
  /** Pills and cards, below lg: stay on one row that scrolls sideways instead of wrapping. For filters, not form choices. */
  scroll?: boolean
  /** Tiles, on phones: keep the columns and drop the descriptions (default: one tile per row). */
  compact?: boolean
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

const row = useTemplateRef<HTMLElement>('row')

const SCROLL_ROW = 'relative max-lg:-m-1 max-lg:max-w-[calc(100%+0.5rem)] max-lg:overflow-x-auto max-lg:p-1 max-lg:[scrollbar-width:none] max-lg:*:shrink-0'

/** Brings the chosen pill into view when the row scrolls. */
function revealChosen() {
  const chosen = row.value?.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (props.scroll && row.value && chosen) {
    row.value.scrollTo({ left: chosen.offsetLeft - (row.value.clientWidth - chosen.offsetWidth) / 2 })
  }
}

onMounted(revealChosen)
watch(model, revealChosen, { flush: 'post' })

function tone(option: ChipOption<T>) {
  return TONES[option.tone ?? 'secondary']
}
</script>

<template>
  <div
    v-if="look === 'pill'"
    ref="row"
    role="group"
    :aria-label="label"
    class="flex gap-2"
    :class="scroll ? [SCROLL_ROW, 'lg:flex-wrap'] : 'flex-wrap'"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      :aria-pressed="model === option.value"
      :disabled="option.disabled"
      class="inline-flex h-12 items-center gap-2 sm:px-4.5 rounded-md border px-3 text-left whitespace-nowrap text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      :class="model === option.value ? 'border-secondary-500 bg-secondary-500 text-white' : 'border-accented bg-default text-ink hover:bg-sand'"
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
    <!-- One more pill that does more than choose, such as UiDateRange. -->
    <slot />
  </div>

  <div
    v-else-if="look === 'card'"
    ref="row"
    role="group"
    :aria-label="label"
    class="gap-2"
    :class="scroll ? [SCROLL_ROW, 'flex max-lg:-mb-3 max-lg:pb-3 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(76px,1fr))]'] : 'grid grid-cols-[repeat(auto-fit,minmax(76px,1fr))]'"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      :aria-pressed="model === option.value"
      :disabled="option.disabled"
      class="flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center shadow-raised transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500 disabled:cursor-not-allowed disabled:opacity-50"
      :class="[
        scroll ? 'max-lg:w-24' : '',
        model === option.value ? 'border-secondary-500 bg-secondary-500 text-white' : 'border-line bg-default text-ink hover:bg-sand active:bg-secondary-100'
      ]"
      @click="model = option.value"
    >
      <span
        v-if="option.icon"
        class="flex size-8 shrink-0 items-center justify-center rounded-full transition-colors"
        :class="model === option.value ? 'bg-default/20 text-white' : tone(option).icon"
      >
        <UIcon
          :name="option.icon"
          class="size-5"
        />
      </span>
      <span class="flex w-full flex-1 items-center justify-center text-[13px] leading-tight font-semibold"><span class="line-clamp-2 min-w-0 wrap-break-word">{{ option.label }}</span></span>
      <span
        v-if="option.sub"
        class="text-xs"
        :class="model === option.value ? 'text-secondary-200' : 'text-muted'"
      >{{ option.sub }}</span>
    </button>
  </div>

  <div
    v-else
    role="group"
    :aria-label="label"
    class="grid gap-2"
    :class="compact ? 'grid-cols-[repeat(var(--columns),minmax(0,1fr))]' : [stacked ? 'grid-cols-2' : 'grid-cols-1', 'sm:grid-cols-[repeat(var(--columns),minmax(0,1fr))]']"
    :style="{ '--columns': columns }"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      :aria-pressed="model === option.value"
      :disabled="option.disabled"
      class="flex rounded-xl border-2 text-left text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      :class="[
        compact ? 'min-h-14 p-2 sm:min-h-16 sm:p-3' : 'min-h-16 p-3',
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
          :class="compact ? 'max-sm:hidden' : ''"
        >{{ option.sub }}</span>
      </span>
    </button>
  </div>
</template>
