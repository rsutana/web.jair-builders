<script setup lang="ts">
import type { Product } from '~/types/api'

/** The barcode picture under the barcode field, following what is typed (`code`), and its label printing. */
const props = defineProps<{ product: Product, code: string }>()

const printWindow = usePrintWindow()
const isPrintable = computed(() => !!toEan13(props.code))
// The label page prints the saved barcode, not the one being typed.
const isSaved = computed(() => props.code === (props.product.barcode ?? ''))

const note = computed(() => {
  if (!props.code) {
    return 'No barcode. Find it at the counter by name or SKU.'
  }
  if (!isPrintable.value) {
    return `${props.code}: the maker's barcode on the item. Scan it at the counter.`
  }

  return isSaved.value ? 'Scan this at the counter. Print a label for items that don\'t carry it.' : 'Save the product to print the new barcode.'
})
</script>

<template>
  <div class="flex gap-4 rounded-md bg-default p-4 max-sm:flex-col sm:items-center ring ring-line">
    <div
      v-if="isPrintable"
      class="w-48 shrink-0"
    >
      <UiBarcode
        :code="code"
        :bar-height="30"
      />
    </div>
    <UIcon
      v-else
      name="i-lucide-scan-barcode"
      class="size-10 shrink-0 text-muted"
    />
    <div class="flex min-w-0 flex-col items-start gap-2">
      <p class="text-sm wrap-anywhere text-muted">
        {{ note }}
      </p>
      <UButton
        v-if="isPrintable"
        label="Print label"
        icon="i-lucide-printer"
        color="secondary"
        variant="outline"
        :disabled="!isSaved"
        @click="printWindow.label(product.id)"
      />
    </div>
  </div>
</template>
