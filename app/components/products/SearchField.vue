<script setup lang="ts">
import type { ProductOption } from '~/types/api'

/**
 * Product search with a preview of what matches: any word order, small misspellings, letters marked.
 *
 * With `showAll` it filters a list: `v-model` is the term the list uses. It follows the typing, already debounced;
 * the first row, Enter, Clear and leaving the field set it at once. Without it, it picks products for a form and empties after each one;
 * Enter (a scanner) then takes only an exact SKU or barcode, or the one product that matches as typed.
 */
const props = defineProps<{
  placeholder: string
  label: string
  /** What the first row shows all of: "products", "movements". */
  showAll?: string
  /** Quantities and prices of this store; without it those of the picked one. */
  storeId?: number
  /** Filters the results stay within. */
  query?: Record<string, unknown>
  disabled?: boolean
  /** Products that are listed but can't be picked. */
  isBlocked?: (product: ProductOption) => boolean
}>()
const emit = defineEmits<{ pick: [product: ProductOption] }>()
const applied = defineModel<string>({ default: '' })

interface Row { type?: 'label', label?: string, value?: string, all?: boolean, product?: ProductOption, disabled?: boolean, class?: string, onSelect?: (event: Event) => void }

const { term, found, isLoading, settle, clear } = useProductSearch({ storeId: () => props.storeId, query: () => props.query })
const field = useTemplateRef('field')
const wrapper = useTemplateRef('wrapper')
const isPhone = useMediaQuery('(max-width: 767px)')
const isOpen = ref(false)
/** Until an arrow key or the pointer is used no product looks chosen, as Enter would not take it. */
const isChoosing = ref(false)
const usesArrows = ref(false)

const typed = computed(() => term.value.trim())
const isShown = computed(() => isOpen.value && !!typed.value && (!!props.showAll || !!found.value || isLoading.value))
const isCurrent = computed(() => found.value?.term === typed.value)

watch(applied, (value) => {
  if (value !== typed.value) term.value = value
}, { immediate: true })

// The list behind the preview follows the typing.
watchDebounced(typed, (value) => {
  if (props.showAll) applied.value = value
}, { debounce: 250 })

// Other results: what the arrows pointed at may be gone.
watch(found, () => {
  usesArrows.value = false
  isChoosing.value = false
})

// The keyboard takes half of a phone: move the field up so the list has the rest.
watch(isShown, (value) => {
  if (value && isPhone.value) {
    wrapper.value?.scrollIntoView({ block: 'start' })
  }
})

const items = computed<Row[][]>(() => {
  const { products = [], isClose = false, term: searched = '' } = found.value ?? {}
  const rows = products.map((product): Row => ({
    // The term is part of the value because rows are drawn again only when it changes.
    value: `${product.id} ${searched}`,
    product,
    disabled: props.isBlocked?.(product),
    class: isChoosing.value || props.showAll ? '' : 'data-highlighted:not-data-disabled:before:bg-transparent',
    onSelect: event => pick(product, event)
  }))

  return [
    ...(props.showAll ? [[{ value: `all ${isCurrent.value} ${typed.value}`, all: true, onSelect: apply }]] : []),
    ...(rows.length ? [[{ type: 'label' as const, label: isClose ? 'No exact match. Closest:' : 'Products' }, ...rows]] : [])
  ]
})

const note = computed(() => {
  if (!found.value) return isLoading.value ? 'Searching…' : ''
  const { products, total } = found.value
  if (!total) {
    // Movements can still match by document number.
    return !isCurrent.value ? 'Searching…' : props.showAll === 'movements' ? '' : 'No products match.'
  }

  return total > products.length ? `${products.length} of ${total} shown. Keep typing to narrow it down.` : ''
})

function onType(value: string) {
  term.value = value
  usesArrows.value = false
  isChoosing.value = false
  isOpen.value = true
}

function apply(event?: Event) {
  event?.preventDefault()
  applied.value = typed.value
  isOpen.value = false
}

function pick(product: ProductOption, event?: Event) {
  event?.preventDefault()
  isOpen.value = false
  if (props.showAll) {
    applied.value = typed.value
  } else {
    clear()
  }
  emit('pick', product)
}

function empty() {
  clear()
  applied.value = ''
  isOpen.value = false
  field.value?.inputRef?.focus()
}

async function onEnter(event: KeyboardEvent) {
  if (event.isComposing) return
  if (isShown.value && usesArrows.value) return

  // Never the row that happens to be first, and never the form around the field.
  event.preventDefault()
  event.stopPropagation()
  if (props.showAll) {
    apply()
  } else {
    await pickExact()
  }
}

async function pickExact() {
  const asked = typed.value
  const result = await settle()
  if (!result || typed.value !== asked) return

  const { products, total, isClose } = result
  const hit = products.find(product => isProductCode(product, asked)) ?? (total === 1 && !isClose ? products[0] : undefined)
  if (hit && !props.isBlocked?.(hit)) {
    pick(hit)
  } else {
    isOpen.value = true
  }
}

function onArrow(event: KeyboardEvent) {
  // The first press shows the first product instead of skipping it.
  if (isShown.value && !props.showAll && !isChoosing.value && event.key === 'ArrowDown') {
    event.preventDefault()
    event.stopPropagation()
  }
  if (isShown.value) {
    usesArrows.value = true
    isChoosing.value = true
  }
}

/** The list shows what the field says once the field is left. */
function onLeave() {
  if (props.showAll) applied.value = typed.value
}

function availability(product: ProductOption): { text: string, class: string } {
  if (product.stock_status === 'not_stocked') return { text: 'Not stocked here', class: 'text-muted' }
  if (product.qty_available <= 0) return { text: 'None available', class: 'text-error' }

  return { text: `${qty(product.qty_available, product.unit)} available`, class: product.stock_status === 'low' ? 'text-warning' : 'text-muted' }
}
</script>

<template>
  <div
    ref="wrapper"
    class="relative scroll-mt-36"
    @keydown.enter.capture="onEnter"
    @keydown.down.capture="onArrow"
    @keydown.up.capture="onArrow"
    @focusout="onLeave"
  >
    <UInputMenu
      ref="field"
      mode="autocomplete"
      :model-value="term"
      :open="isShown"
      :items="items"
      value-key="value"
      ignore-filter
      open-on-click
      icon="i-lucide-search"
      :trailing="false"
      :content="{ align: 'start' }"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-label="label"
      enterkeyhint="search"
      autocapitalize="off"
      spellcheck="false"
      class="w-full"
      :ui="{
        base: term ? 'pe-12' : '',
        content: 'w-[max(var(--reka-combobox-trigger-width),min(34rem,calc(100vw-2rem)))] max-h-[min(32rem,var(--reka-combobox-content-available-height,32rem))] rounded-xl',
        label: 'text-sm text-muted font-semibold',
        item: 'min-h-12 gap-3 data-highlighted:not-data-disabled:before:bg-secondary-100'
      }"
      @update:model-value="value => onType(String(value ?? ''))"
      @update:open="value => isOpen = value"
      @pointermove="isChoosing = true"
    >
      <template #item="{ item }">
        <template v-if="item.all">
          <UIcon
            name="i-lucide-text-search"
            class="size-5 shrink-0 text-secondary-500"
          />
          <span class="min-w-0 flex-1 break-words">All {{ showAll }} matching <strong>“{{ typed }}”</strong></span>
          <UBadge
            v-if="isCurrent && found?.total"
            :label="productCount(found.total)"
            color="secondary"
            variant="soft"
            class="shrink-0 rounded-full"
          />
        </template>
        <template v-else-if="item.product">
          <UIcon
            :name="item.product.category?.icon ?? DEFAULT_CATEGORY_ICON"
            class="size-5 shrink-0 text-muted"
          />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="font-medium text-highlighted"><UiMatchText
              :text="item.product.name"
              :term="found?.term ?? ''"
              :is-close="found?.isClose"
            /></span>
            <span class="text-sm break-words text-muted">
              SKU <UiMatchText
                :text="item.product.sku"
                :term="found?.term ?? ''"
              />
              <template v-if="item.product.brand"> · <UiMatchText
                :text="item.product.brand.name"
                :term="found?.term ?? ''"
                :is-close="found?.isClose"
              /></template>
              <template v-if="item.product.barcode"> · <UiMatchText
                :text="item.product.barcode"
                :term="found?.term ?? ''"
                is-barcode
              /></template>
            </span>
          </span>
          <span class="flex shrink-0 flex-col items-end text-sm">
            <span class="font-semibold text-highlighted">{{ peso(item.product.selling.price) }}</span>
            <span :class="availability(item.product).class">{{ item.product.is_active ? availability(item.product).text : 'Inactive' }}</span>
          </span>
        </template>
      </template>
      <template #empty>
        {{ note }}
      </template>
      <template #content-bottom>
        <p
          v-if="note && items.length"
          class="border-t border-default px-3 py-2 text-sm text-muted"
        >
          {{ note }}
        </p>
      </template>
    </UInputMenu>
    <UButton
      v-if="term && !disabled"
      icon="i-lucide-x"
      color="neutral"
      variant="ghost"
      square
      class="absolute inset-y-0 end-0.5 my-auto h-11"
      aria-label="Clear the search"
      @click="empty"
    />
    <span
      class="sr-only"
      role="status"
    >{{ isShown && isCurrent ? found?.isClose ? `No exact match, ${productCount(found.total)} spelled like it` : `${productCount(found?.total)} found` : '' }}</span>
  </div>
</template>
