<script setup lang="ts">
import type { Product, Unit } from '~/types/api'

const emit = defineEmits<{ created: [product: Product], cancel: [] }>()

const api = useApi()
const toast = useToast()
const { categories, suppliers } = useCatalog()

const form = reactive({
  sku: '', name: '', category_id: undefined as number | undefined, preferred_supplier_id: undefined as number | undefined,
  unit: 'piece' as Unit, price: '', average_cost: '', min_price: '', barcode: '', is_decimal_qty: false,
  reorder_level: undefined as number | undefined, max_stock: undefined as number | undefined, opening_qty: undefined as number | undefined
})
const { busy: saving, error, run } = useAction()

const categoryItems = computed(() => categories.value.map(c => ({ label: c.name, value: c.id })))
const supplierItems = computed(() => suppliers.value.map(s => ({ label: s.name, value: s.id })))
const { options, label } = useLookups()
const unitName = computed(() => label('units', form.unit))
const qtyStep = computed(() => form.is_decimal_qty ? 0.5 : 1)
const unitItems = computed(() => options('units').map(unit => ({ label: unit.name, value: unit.code })))
watch(() => form.unit, (code) => {
  form.is_decimal_qty = options('units').find(unit => unit.code === code)?.allows_decimal ?? form.is_decimal_qty
})

const live = computed(() => {
  const price = Number.parseFloat(form.price)
  const cost = Number.parseFloat(form.average_cost)
  const ok = price > 0 && cost > 0
  const profit = ok ? price - cost : 0

  return {
    rows: [
      { label: 'Profit / unit', value: ok ? peso(profit) : '—' },
      { label: 'Margin', value: ok ? percent(profit / price * 100) : '—' },
      { label: 'Markup', value: ok ? percent(profit / cost * 100) : '—' }
    ],
    bad: ok && profit < 0,
    note: !ok
      ? 'Enter cost and selling price to see profit, margin and markup.'
      : profit < 0
        ? 'Selling price is below cost: every sale would lose money.'
        : 'Cost is a starting estimate. The first goods receipt replaces it with the actual average cost.'
  }
})

function numberOrNull(value: string): number | null {
  return value === '' ? null : Number.parseFloat(value)
}

async function save() {
  const product = await run(() => api.post<Product>('/products', {
    ...form,
    price: numberOrNull(form.price),
    average_cost: numberOrNull(form.average_cost),
    min_price: numberOrNull(form.min_price),
    reorder_level: form.reorder_level ?? null,
    max_stock: form.max_stock ?? null,
    opening_qty: form.opening_qty ?? null,
    barcode: form.barcode || null
  }))
  if (product) {
    const stockNote = product.qty_on_hand ? 'Opening stock posted.' : 'Add opening stock from Stock → Adjust.'
    const barcodeNote = form.barcode ? '' : ` Barcode ${product.barcode} assigned; print a label from the product.`
    toast.add({ title: `${product.sku} created`, description: stockNote + barcodeNote, color: 'success', icon: 'i-lucide-check' })
    emit('created', product)
  } else if (error.value) {
    toast.add({ title: 'Fix the highlighted fields', description: error.value.message, color: 'error', icon: 'i-lucide-circle-alert' })
  }
}
</script>

<template>
  <form
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent="save"
  >
    <div class="grid grid-cols-2 items-end gap-3">
      <UiField
        label="SKU"
        required
        info="Letters, numbers and dashes."
        :error="error?.field('sku')"
      >
        <UInput
          v-model="form.sku"
          class="w-full uppercase"
          autofocus
        />
      </UiField>
      <UiField
        label="Barcode"
        hint="optional"
        info="Scan the maker's barcode, or leave blank to get one."
        :error="error?.field('barcode')"
      >
        <UInput
          v-model="form.barcode"
          class="w-full"
        />
      </UiField>
    </div>
    <UFormField
      label="Name"
      required
      :error="error?.field('name')"
    >
      <UInput
        v-model="form.name"
        class="w-full"
      />
    </UFormField>
    <div class="grid grid-cols-2 items-end gap-3">
      <UFormField
        label="Category"
        required
        :error="error?.field('category_id')"
      >
        <USelect
          v-model="form.category_id"
          :items="categoryItems"
          placeholder="Pick a category"
          class="w-full"
        />
      </UFormField>
      <UFormField
        label="Sold by"
        required
        :error="error?.field('unit')"
      >
        <USelect
          v-model="form.unit"
          :items="unitItems"
          class="w-full"
        />
      </UFormField>
    </div>
    <UCheckbox
      v-model="form.is_decimal_qty"
      label="Sold in fractions (wire per meter, nails per kilo)"
    />
    <div class="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
      <UFormField
        label="Selling price"
        required
        class="max-sm:col-span-2"
        :error="error?.field('price')"
      >
        <UInput
          v-model="form.price"
          inputmode="decimal"
          class="w-full"
        />
      </UFormField>
      <UiField
        label="Cost estimate"
        info="Owner only. The first goods receipt replaces it."
        :error="error?.field('average_cost')"
      >
        <UInput
          v-model="form.average_cost"
          inputmode="decimal"
          class="w-full"
        />
      </UiField>
      <UiField
        label="Minimum price"
        info="Below this needs the Owner PIN. Blank = selling price."
        :error="error?.field('min_price')"
      >
        <UInput
          v-model="form.min_price"
          inputmode="decimal"
          class="w-full"
          placeholder="= price"
        />
      </UiField>
    </div>
    <div class="flex flex-col gap-2 rounded-xl bg-sand p-3">
      <div class="grid grid-cols-3 gap-2">
        <div
          v-for="row in live.rows"
          :key="row.label"
        >
          <div class="text-xs font-semibold text-muted">
            {{ row.label }}
          </div>
          <div
            class="font-display text-lg font-bold"
            :class="live.bad ? 'text-error' : ''"
          >
            {{ row.value }}
          </div>
        </div>
      </div>
      <p
        class="text-sm"
        :class="live.bad ? 'text-error' : 'text-muted'"
      >
        {{ live.note }}
      </p>
    </div>
    <div class="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
      <UiField
        :label="`Reorder at (${unitName})`"
        info="Marked Low and suggested for ordering when available stock drops below this."
        :error="error?.field('reorder_level')"
      >
        <UInputNumber
          v-model="form.reorder_level"
          :min="0"
          :step="qtyStep"
          :step-snapping="!form.is_decimal_qty"
          placeholder="0"
          class="w-full"
        />
      </UiField>
      <UiField
        :label="`Max stock (${unitName})`"
        info="Restock up to this. Suggested order = max − available − on order."
        :error="error?.field('max_stock')"
      >
        <UInputNumber
          v-model="form.max_stock"
          :min="0"
          :step="qtyStep"
          :step-snapping="!form.is_decimal_qty"
          placeholder="0"
          class="w-full"
        />
      </UiField>
      <UiField
        :label="`Opening stock (${unitName})`"
        class="max-sm:col-span-2"
        info="What's on the shelf now. Posted once as an opening balance."
        :error="error?.field('opening_qty')"
      >
        <UInputNumber
          v-model="form.opening_qty"
          :min="0"
          :step="qtyStep"
          :step-snapping="!form.is_decimal_qty"
          placeholder="0"
          class="w-full"
        />
      </UiField>
    </div>
    <UFormField
      v-if="supplierItems.length"
      label="Usual supplier"
      hint="optional"
    >
      <USelect
        v-model="form.preferred_supplier_id"
        :items="supplierItems"
        placeholder="None"
        class="w-full"
      />
    </UFormField>
    <div class="flex justify-end gap-2">
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        label="Create product"
        color="primary"
        :loading="saving"
      />
    </div>
  </form>
</template>
