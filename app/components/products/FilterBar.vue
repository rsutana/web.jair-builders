<script setup lang="ts">
import type { ProductListMeta } from '~/types/api'

/**
 * Filters above a product list (Products, Stock on hand): the search and the pickers named in `by`,
 * under pills for the stock level when `by` has it (Products shows `ProductsLevelTiles` instead). All but the search live in the URL, read with `useProductFilters()`.
 */
const props = defineProps<{
  by: ('level' | 'category' | 'brand' | 'supplier')[]
  /** Products per stock level, from the list's `meta`. */
  counts?: ProductListMeta['counts']
  placeholder: string
}>()

const search = defineModel<string>('search', { required: true })

const { categories, categoryItems, brands, suppliers } = useCatalog()
const { filter, category, brand, supplier, levels, link } = useProductFilters()

const pickers = computed(() => [
  { key: 'category' as const, value: category.value, items: categoryItems.value, placeholder: 'All categories', icon: 'i-lucide-tags' },
  // The chosen category's brands come first.
  { key: 'brand' as const, value: brand.value, items: brandPickerItems(brands.value, categories.value.find(({ id }) => id === category.value)), placeholder: 'All brands', icon: 'i-lucide-badge-check' },
  { key: 'supplier' as const, value: supplier.value, items: suppliers.value.map(({ id, name }) => ({ value: id, label: name })), placeholder: 'All suppliers', icon: 'i-lucide-truck' }
].filter(({ key, items }) => props.by.includes(key) && items.flat().length))
</script>

<template>
  <div class="flex flex-col gap-4">
    <UiChipGroup
      v-if="by.includes('level')"
      :model-value="filter"
      :options="levels(counts)"
      label="Filter by stock level"
      scroll
      @update:model-value="value => navigateTo(link({ filter: value }))"
    />
    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        :placeholder="placeholder"
        class="w-full sm:max-w-sm sm:min-w-56 sm:flex-[1.5]"
        aria-label="Search products"
      />
      <USelectMenu
        v-for="picker in pickers"
        :key="picker.key"
        :model-value="picker.value"
        :items="picker.items"
        value-key="value"
        :icon="picker.icon"
        :placeholder="picker.placeholder"
        :search-input="{ placeholder: `Find ${picker.key}` }"
        clear
        class="w-full sm:w-auto sm:min-w-40 sm:flex-1"
        :aria-label="`Filter by ${picker.key}`"
        @update:model-value="id => navigateTo(link({ [picker.key]: id }))"
      />
    </div>
  </div>
</template>
