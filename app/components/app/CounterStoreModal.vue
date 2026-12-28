<script setup lang="ts">
/** Asks which store this counter sells for. Without an answer there is nothing to sell, so the first time it can't be closed. */
const open = defineModel<boolean>('open', { default: false })

const pos = usePosStore()
const { counter, mustChoose, openStores, choose } = useCounterStore()
const picked = ref<number | null>(null)

watch(open, (isOpen) => {
  if (isOpen) picked.value = counter.value?.id ?? null
}, { immediate: true })

const options = computed(() => openStores.value.map(({ id, name, code }) => ({ value: id, label: name, sub: code, icon: 'i-lucide-store', tone: 'secondary' as const })))
const emptiesCart = computed(() => !pos.isEmpty && picked.value !== null && picked.value !== counter.value?.id)

/** The outline of a focused first tile would look like the store is already chosen. */
function keepFocus(event: Event) {
  event.preventDefault()
}

function save() {
  if (picked.value === null) return
  if (emptiesCart.value) pos.clear()
  choose(picked.value)
  open.value = false
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Which store is this counter in?"
    description="Sales here take stock from that store. This device remembers it."
    :dismissible="!mustChoose"
    :close="!mustChoose"
    :content="{ onOpenAutoFocus: keepFocus }"
  >
    <template #body>
      <div class="flex flex-col gap-4">
        <UiChipGroup
          v-model="picked"
          :options="options"
          look="tile"
          label="Store"
        />
        <UAlert
          v-if="emptiesCart"
          color="warning"
          variant="soft"
          icon="i-lucide-triangle-alert"
          :title="`The current sale has ${pos.lines.length} item(s) and will be cleared.`"
          description="To keep it, hold the sale first."
        />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          v-if="!mustChoose"
          label="Cancel"
          color="neutral"
          variant="outline"
          size="xl"
          @click="open = false"
        />
        <UButton
          :label="emptiesCart ? 'Clear sale and change store' : 'Use this store'"
          :color="emptiesCart ? 'error' : 'primary'"
          size="xl"
          :disabled="picked === null"
          @click="save"
        />
      </div>
    </template>
  </UModal>
</template>
