<script setup lang="ts">
/** Which store the back office shows. Every page follows. `collapsed`: an icon only (folded sidebar); `narrow`: the name only. */
const { collapsed = false, narrow = false } = defineProps<{ collapsed?: boolean, narrow?: boolean }>()

const { stores, store, pick } = useStores()
const ALL = 0

const items = computed(() => [
  { value: ALL, label: 'All stores', icon: 'i-lucide-layers' },
  ...stores.value.map(({ id, name, is_active }) => ({ value: id, label: is_active ? name : `${name} (closed)`, icon: 'i-lucide-store' }))
])
const current = computed(() => store.value?.id ?? ALL)
const currentItem = computed(() => items.value.find(({ value }) => value === current.value))

const menu = computed(() => items.value.map(({ value, label, icon }) => ({
  label, icon, type: 'checkbox' as const, checked: value === current.value, onSelect: () => { pick(value || null) }
})))
</script>

<template>
  <UDropdownMenu
    v-if="collapsed"
    :items="menu"
    :content="{ side: 'right', align: 'start' }"
  >
    <UButton
      :icon="currentItem?.icon"
      :aria-label="`Store shown: ${currentItem?.label}`"
      :title="currentItem?.label"
      square
      color="secondary"
      class="bg-secondary-700 hover:bg-secondary-400"
    />
  </UDropdownMenu>
  <USelect
    v-else
    :model-value="current"
    :items="items"
    :icon="narrow ? undefined : currentItem?.icon"
    aria-label="Store shown"
    class="w-full"
    :ui="{ base: 'bg-secondary-700 text-white ring-secondary-400 hover:bg-secondary-600 focus-visible:ring-white', leadingIcon: 'text-secondary-200', trailingIcon: 'text-secondary-200', value: 'font-semibold' }"
    @update:model-value="(id: number) => pick(id || null)"
  />
</template>
