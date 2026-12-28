<script setup lang="ts" generic="V extends string | number">
/**
 * `USelectMenu` that finds its options in any word order and with small misspellings (`searchList()`) and marks
 * what matched. Takes the props, slots and events of `USelectMenu`; items are `{ label, value }`, in groups or not.
 */
interface Item { label: string, value: V | number, icon?: string, type?: 'label' }

defineOptions({ inheritAttrs: false })

const props = defineProps<{ items: Item[] | Item[][] }>()
const model = defineModel<V | null>()
const open = defineModel<boolean>('open', { default: false })
const searchTerm = defineModel<string>('searchTerm', { default: '' })

const groups = computed(() => (Array.isArray(props.items[0]) ? props.items : [props.items]) as Item[][])
const found = computed(() => searchList(groups.value.flat().filter(({ type }) => type !== 'label'), searchTerm.value, ({ label }) => ({ name: label })))

/** The groups with only what matches; a heading goes when nothing under it is left. */
const shown = computed(() => {
  if (!searchTerm.value.trim()) return groups.value

  return groups.value
    .map(group => [...group.filter(({ type }) => type === 'label'), ...found.value.items.filter(item => group.includes(item))])
    .filter(group => group.some(({ type }) => type !== 'label'))
})
</script>

<template>
  <USelectMenu
    v-bind="$attrs"
    v-model:open="open"
    v-model:search-term="searchTerm"
    :model-value="(model as never)"
    :items="shown"
    value-key="value"
    ignore-filter
    @update:model-value="value => model = value as V"
  >
    <template #item-label="{ item }">
      <UiMatchText
        :text="item.label"
        :term="searchTerm"
        :is-close="found.isClose"
      />
    </template>
  </USelectMenu>
</template>
