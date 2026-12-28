<script setup lang="ts">
import type { Product, StoreSettings } from '~/types/api'

definePageMeta({ layout: false, permission: 'manage-products' })
useHead({ style: [{ innerHTML: '@page { size: 50mm 30mm; margin: 0; } body { background: #fff; }' }] })

const route = useRoute()
const api = useApi()
const product = ref<Product | null>(null)
const store = ref<StoreSettings | null>(null)
const copies = ref(1)
const { error, run } = useAction({ isSilent: true })

onMounted(async () => {
  const loaded = await run(() => Promise.all([api.get<Product>(`/products/${route.params.id}`), useStoreSettings().load()]))
  if (loaded) {
    [product.value, store.value] = loaded
  }
})

function print() {
  window.print()
}

const printable = computed(() => toEan13(product.value?.barcode))
</script>

<template>
  <div class="bg-white text-ink">
    <div class="flex flex-col gap-3 p-4 print:hidden">
      <p
        v-if="error"
        class="text-error"
      >
        {{ error.message }}
      </p>
      <template v-if="product">
        <div class="font-display text-lg font-bold">
          Barcode label · {{ product.sku }}
        </div>
        <p
          v-if="!printable"
          class="text-muted"
        >
          {{ product.barcode ? `${product.barcode} is the maker's barcode, already printed on the item. No label needed.` : 'This product has no barcode yet.' }}
        </p>
        <template v-else>
          <p class="text-sm text-muted">
            Label size 50 × 30 mm, one per page. Set the label printer's paper size to match.
          </p>
          <div class="flex items-end gap-3">
            <UFormField label="Copies">
              <UInputNumber
                v-model="copies"
                :min="1"
                :max="100"
                size="xl"
                class="w-36"
              />
            </UFormField>
            <UButton
              label="Print labels"
              icon="i-lucide-printer"
              color="primary"
              size="xl"
              @click="print"
            />
          </div>
        </template>
      </template>
    </div>

    <div
      v-if="product && store && printable"
      class="flex flex-col items-start gap-3 px-4 pb-4 print:gap-0 print:p-0"
    >
      <div
        v-for="copy in copies"
        :key="copy"
        class="flex h-[30mm] w-[50mm] flex-col overflow-hidden px-[2.5mm] py-[1.5mm] ring ring-line break-after-page print:ring-0 last:break-after-auto"
      >
        <div class="truncate text-[6pt] leading-tight">
          {{ store.business_name }}
        </div>
        <div class="line-clamp-2 text-[8pt] font-bold leading-tight">
          {{ product.name }}
        </div>
        <UiBarcode
          :code="printable"
          :bar-height="18"
          class="mt-auto"
        />
        <div class="flex items-baseline justify-between text-[7pt] leading-tight">
          <span>{{ product.sku }}</span>
          <span class="text-[9pt] font-bold">{{ peso(product.selling.price) }} / {{ product.unit }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
