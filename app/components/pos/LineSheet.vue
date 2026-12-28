<script setup lang="ts">
import type { CounterProduct } from '~/types/api'

const props = defineProps<{ product: CounterProduct | null, currentQty: number, discountPct: number, isNew: boolean }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ commit: [qty: number, discountPct: number], remove: [] }>()

const auth = useAuthStore()
const { settings } = useStoreSettings()
const toast = useToast()
const { counter } = useCounterStore()
const buffer = ref('')
const discount = ref(0)

watch(open, (value) => {
  if (value) {
    buffer.value = props.isNew ? '' : qtyNumber(props.currentQty)
    discount.value = props.discountPct
  }
})

const limit = computed(() => settings.value?.clerk_discount_limit ?? 5)
const discountOptions = [0, 2, 5, 10, 15].map(value => ({ value, label: value ? `${value}%` : 'None' }))
const value = computed(() => Number.parseFloat(buffer.value) || 0)
/** What the others have, to send the customer there or ask for a transfer. */
const elsewhere = computed(() => props.product?.stores?.filter(store => store.store_id !== counter.value?.id && store.qty_available > 0) ?? [])
const overStock = computed(() => props.product ? value.value > props.product.qty_available : false)

function commit() {
  if (value.value <= 0) {
    toast.add({ title: 'Enter a quantity greater than 0.', color: 'warning' })

    return
  }
  emit('commit', value.value, discount.value)
  open.value = false
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="product?.name"
    :description="product ? `${peso(product.selling.price)} per ${product.unit} · ${qty(product.qty_available, product.unit)} available` : ''"
    :ui="{ content: 'max-w-3xl' }"
  >
    <template #body>
      <div
        v-if="product"
        class="grid gap-6 sm:grid-cols-[1fr_300px]"
      >
        <div class="flex flex-col gap-4">
          <div class="rounded-2xl bg-default p-4 ring-2 ring-secondary-500">
            <div class="text-sm font-semibold text-muted">
              Quantity
            </div>
            <div class="font-display text-4xl font-extrabold">
              {{ buffer || '0' }} <span class="text-2xl text-muted">{{ product.unit }}</span>
            </div>
          </div>
          <UAlert
            v-if="overStock"
            color="warning"
            variant="soft"
            icon="i-lucide-triangle-alert"
            :title="`Only ${qty(product.qty_available, product.unit)} in stock.`"
            :description="auth.canApprove ? 'You can override; it will be logged.' : 'Selling it needs the Owner PIN.'"
          />
          <UAlert
            v-if="product.selling.wholesale_price && product.selling.wholesale_min_qty"
            color="success"
            variant="soft"
            icon="i-lucide-tags"
            :title="`Wholesale ${peso(product.selling.wholesale_price)} from ${qty(product.selling.wholesale_min_qty, product.unit)}`"
          />
          <section
            v-if="elsewhere.length"
            class="flex flex-col gap-1 rounded-xl bg-sand p-3"
          >
            <h3 class="text-sm font-semibold text-muted">
              In other stores
            </h3>
            <div
              v-for="store in elsewhere"
              :key="store.store_id"
              class="flex justify-between gap-3 text-[15px]"
            >
              <span>{{ store.name }}</span><span class="font-semibold">{{ qty(store.qty_available, product.unit) }}</span>
            </div>
          </section>
          <div class="flex flex-col gap-2">
            <span class="text-[15px] font-semibold">Discount on this line</span>
            <UiChipGroup
              v-model="discount"
              :options="discountOptions"
              label="Discount"
            />
            <p class="text-sm text-muted">
              {{ auth.canApprove ? 'Owner: any discount, logged with the sale.' : `Up to ${limit}% you can give yourself. More needs the Owner PIN.` }}
            </p>
          </div>
        </div>
        <UiTouchKeypad
          v-model="buffer"
          :allow-decimal="product.is_decimal_qty"
          :decimals="product.is_decimal_qty ? 2 : 0"
          :max-length="7"
        />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full gap-2">
        <UButton
          v-if="!isNew"
          label="Remove line"
          icon="i-lucide-trash-2"
          color="error"
          variant="outline"
          size="xl"
          :ui="{ label: 'max-sm:sr-only' }"
          @click="emit('remove'); open = false"
        />
        <UButton
          label="Cancel"
          color="neutral"
          variant="outline"
          size="xl"
          class="ms-auto"
          @click="open = false"
        />
        <UButton
          :label="isNew ? 'Add to cart' : 'Update line'"
          color="primary"
          size="xl"
          class="max-sm:flex-1 sm:min-w-48"
          @click="commit"
        />
      </div>
    </template>
  </UModal>
</template>
