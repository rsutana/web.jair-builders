<script setup lang="ts">
import type { ProductOption } from '~/types/api'

/** Products that look like the one being typed in: same SKU, same barcode or a name like it. Empty when there are none. */
const props = defineProps<{ sku: string, name: string, barcode: string }>()
const emit = defineEmits<{ open: [product: ProductOption] }>()

const api = useApi()
// Only a hint: the form works without it.
const { run } = useAction({ isSilent: true })
const products = ref<ProductOption[]>([])
const typed = computed(() => ({ sku: props.sku.trim(), name: props.name.trim(), barcode: props.barcode.trim() }))
const key = computed(() => JSON.stringify(typed.value))

watchDebounced(key, async (asked) => {
  const found = Object.values(typed.value).some(Boolean) ? await run(() => api.get<ProductOption[]>('/products/similar', typed.value)) : []
  if (asked === key.value) {
    products.value = found ?? []
  }
}, { debounce: 400 })
</script>

<template>
  <div
    v-if="products.length"
    class="flex flex-col gap-2 rounded-md bg-primary-50 p-3"
    role="status"
  >
    <span class="text-sm font-semibold">{{ products.length === 1 ? 'Looks like one you already have' : 'Look like some you already have' }}</span>
    <ul class="flex flex-col gap-2">
      <li
        v-for="product in products"
        :key="product.id"
        class="flex items-center justify-between gap-3 rounded-md bg-default py-2 ps-3 pe-2 ring ring-line"
      >
        <span class="flex min-w-0 flex-col">
          <span class="font-semibold"><UiMatchText
            :text="product.name"
            :term="name"
            is-close
          /></span>
          <span class="text-sm break-words text-muted">
            SKU <UiMatchText
              :text="product.sku"
              :term="sku"
            />
            <template v-if="product.barcode"> · <UiMatchText
              :text="product.barcode"
              :term="barcode"
              is-barcode
            /></template>
            <template v-if="!product.is_active"> · Inactive</template>
          </span>
        </span>
        <UButton
          label="Open"
          color="neutral"
          variant="outline"
          class="shrink-0"
          :aria-label="`Open ${product.name} instead`"
          @click="emit('open', product)"
        />
      </li>
    </ul>
  </div>
</template>
