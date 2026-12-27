<script setup lang="ts">
import type { ActionResult, Product } from '~/types/api'

const props = defineProps<{ product: Product }>()
const emit = defineEmits<{ updated: [product: Product], edit: [] }>()

const api = useApi()
const toast = useToast()
const auth = useAuthStore()
const printWindow = usePrintWindow()
const printableBarcode = computed(() => toEan13(props.product.barcode))
const editing = ref(false)
const newPrice = ref('')
const newMin = ref('')
const { busy: saving, error, run } = useAction()

watch(() => props.product.id, () => {
  editing.value = false
})

const stock = computed(() => [
  { label: 'On hand', value: qty(props.product.qty_on_hand) },
  { label: 'Reserved', value: qty(props.product.qty_reserved) },
  { label: 'Available', value: qty(props.product.qty_available) },
  { label: 'Damaged', value: qty(props.product.qty_damaged) }
])

const prices = computed(() => [
  { label: 'Selling price', value: `${peso(props.product.price)} / ${props.product.unit}` },
  ...(props.product.wholesale_price ? [{ label: `Wholesale from ${qty(props.product.wholesale_min_qty, props.product.unit)}`, value: peso(props.product.wholesale_price) }] : []),
  { label: 'Minimum price (below needs Owner PIN)', value: peso(props.product.min_price) },
  { label: 'Average cost', value: props.product.average_cost == null ? 'Set by first receipt' : peso(props.product.average_cost) },
  { label: 'Gross profit per unit', value: props.product.gross_profit == null ? '—' : peso(props.product.gross_profit) },
  { label: 'Gross margin', value: percent(props.product.margin_pct) },
  { label: 'Markup', value: percent(props.product.markup_pct) }
])

const priceValue = computed(() => Number.parseFloat(newPrice.value))
const minValue = computed(() => newMin.value === '' ? null : Number.parseFloat(newMin.value))
const cost = computed(() => props.product.average_cost ?? null)
const live = computed(() => {
  const price = priceValue.value
  const profit = cost.value !== null && price > 0 ? price - cost.value : null

  return [
    { label: 'Profit / unit', value: profit === null ? '—' : peso(profit) },
    { label: 'Margin', value: profit === null ? '—' : percent(profit / price * 100) },
    { label: 'Markup', value: profit === null || !cost.value ? '—' : percent(profit / cost.value * 100) }
  ]
})
const help = computed(() => {
  const price = priceValue.value
  if (!(price > 0)) {
    return { text: 'Enter a price greater than 0.', bad: false }
  }
  if (cost.value !== null && price < cost.value) {
    return { text: 'Below average cost: every sale would lose money.', bad: true }
  }
  if (price < (minValue.value ?? props.product.min_price)) {
    return { text: 'Below the minimum price; also lower the minimum if this is intended.', bad: true }
  }

  return { text: `Current price ${peso(props.product.price)}.`, bad: false }
})
const canSave = computed(() => priceValue.value > 0 && (priceValue.value !== props.product.price || (minValue.value !== null && minValue.value !== props.product.min_price)))

function startEdit() {
  newPrice.value = String(props.product.price)
  newMin.value = ''
  error.value = null
  editing.value = true
}

async function save() {
  const result = await run(() => api.post<ActionResult<Product>>(`/products/${props.product.id}/price`, { price: priceValue.value, min_price: minValue.value }))
  if (result) {
    emit('updated', result.data)
    editing.value = false
    toast.add({ title: `Price updated to ${peso(result.data.price)}`, description: `Logged as ${result.number}`, color: 'success', icon: 'i-lucide-check' })
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <UButton
      v-if="auth.can('manage-products')"
      label="Edit details"
      icon="i-lucide-pencil"
      color="secondary"
      variant="outline"
      class="self-end"
      @click="emit('edit')"
    />
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div
        v-for="tile in stock"
        :key="tile.label"
        class="flex flex-col rounded-xl bg-sand p-3"
      >
        <span class="text-xs font-semibold text-muted">{{ tile.label }}</span>
        <span class="font-display text-xl font-bold">{{ tile.value }}</span>
      </div>
    </div>

    <section class="flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <h3 class="font-display text-lg font-bold">
          Barcode
        </h3>
        <UButton
          v-if="printableBarcode && auth.can('manage-products')"
          label="Print label"
          icon="i-lucide-printer"
          color="secondary"
          variant="outline"
          @click="printWindow.label(product.id)"
        />
      </div>
      <div class="flex gap-4 rounded-2xl bg-default p-4 max-sm:flex-col sm:items-center ring ring-line">
        <div class="w-48 shrink-0">
          <UiBarcode
            :code="product.barcode"
            :bar-height="30"
          >
            <UIcon
              name="i-lucide-scan-barcode"
              class="size-10 text-muted"
            />
          </UiBarcode>
        </div>
        <p class="text-sm text-muted">
          <template v-if="!product.barcode">
            No barcode. Find it at the counter by name or SKU.
          </template>
          <template v-else-if="printableBarcode">
            Scan this at the counter. Stick a printed label on items that don't carry this barcode.
          </template>
          <template v-else>
            {{ product.barcode }}: the maker's barcode on the item. Scan it at the counter.
          </template>
        </p>
      </div>
    </section>

    <section class="flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <h3 class="font-display text-lg font-bold">
          Pricing
        </h3>
        <UButton
          v-if="!editing"
          label="Edit price"
          icon="i-lucide-pencil"
          color="secondary"
          variant="outline"
          @click="startEdit"
        />
      </div>

      <div
        v-if="editing"
        class="flex flex-col gap-3 rounded-2xl p-4 ring-2 ring-secondary-500"
      >
        <div class="grid grid-cols-2 gap-3">
          <UFormField
            :label="`New price per ${product.unit}`"
            :error="error?.field('price')"
          >
            <UInput
              v-model="newPrice"
              inputmode="decimal"
              size="xl"
              autofocus
              class="w-full"
              :color="help.bad ? 'error' : 'primary'"
              :highlight="help.bad"
            >
              <template #leading>
                ₱
              </template>
            </UInput>
          </UFormField>
          <UFormField
            label="New minimum price"
            hint="optional"
            :error="error?.field('min_price')"
          >
            <UInput
              v-model="newMin"
              inputmode="decimal"
              size="xl"
              class="w-full"
              :placeholder="String(product.min_price)"
            >
              <template #leading>
                ₱
              </template>
            </UInput>
          </UFormField>
        </div>
        <p
          class="text-sm"
          :class="help.bad ? 'text-error' : 'text-muted'"
        >
          {{ help.text }}
        </p>
        <div class="grid grid-cols-3 gap-2">
          <div
            v-for="item in live"
            :key="item.label"
            class="rounded-xl bg-sand p-3"
          >
            <div class="text-xs font-semibold text-muted">
              {{ item.label }}
            </div>
            <div class="font-display text-lg font-bold">
              {{ item.value }}
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            @click="editing = false"
          />
          <UButton
            label="Save price"
            color="primary"
            :loading="saving"
            :disabled="!canSave"
            @click="save"
          />
        </div>
      </div>

      <dl class="divide-y divide-default rounded-2xl bg-default px-4 ring ring-line">
        <div
          v-for="row in prices"
          :key="row.label"
          class="flex justify-between gap-4 py-2.5 text-[15px]"
        >
          <dt class="text-muted">
            {{ row.label }}
          </dt>
          <dd class="font-semibold">
            {{ row.value }}
          </dd>
        </div>
      </dl>
    </section>

    <section
      v-if="product.price_history?.length"
      class="flex flex-col gap-2"
    >
      <h3 class="font-display text-lg font-bold">
        Price history
      </h3>
      <ul class="flex flex-col gap-1.5">
        <li
          v-for="change in product.price_history"
          :key="change.id"
          class="flex justify-between gap-3 text-sm"
        >
          <span class="text-muted">{{ shortDate(change.created_at) }} · {{ change.user?.name }}</span>
          <span class="font-semibold">{{ change.old_price === null ? `Created at ${peso(change.new_price)}` : `${peso(change.old_price)} → ${peso(change.new_price)}` }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
