<script setup lang="ts">
/**
 * Asks which store a form is for. Only show it while `useStoreChoice().mustChoose`: otherwise the store is known.
 * `stores`: others than the open ones of the user, like where a transfer goes.
 */
const { stores, exclude, label = 'Store' } = defineProps<{ label?: string, info?: string, error?: string, stores?: { id: number, name: string }[], exclude?: number }>()
const store = defineModel<number>()

const { openStores } = useStores()
const items = computed(() => (stores ?? openStores.value).filter(({ id }) => id !== exclude).map(({ id, name }) => ({ value: id, label: name })))
</script>

<template>
  <UiField
    :label="label"
    required
    :info="info"
    :error="error"
  >
    <USelect
      v-model="store"
      :items="items"
      icon="i-lucide-store"
      placeholder="Pick a store"
      class="w-full"
    />
  </UiField>
</template>
