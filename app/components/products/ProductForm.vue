<script setup lang="ts">
import type { Brand, Product, Unit } from '~/types/api'

/**
 * Add a product, or edit one when `product` is given. Editing leaves out the price (changed in
 * ProductDetail, where it is logged), the stock (Stock → Adjust) and the SKU.
 */
const props = defineProps<{ product?: Product }>()
const emit = defineEmits<{ saved: [product: Product], cancel: [] }>()

const api = useApi()
const toast = useToast()
const { categories, categoryItems, brands, suppliers, reloadBrands } = useCatalog()

const form = reactive({
  sku: props.product?.sku ?? '',
  name: props.product?.name ?? '',
  category_id: props.product?.category_id,
  brand_id: props.product?.brand_id ?? undefined,
  preferred_supplier_id: props.product?.preferred_supplier_id ?? undefined,
  unit: props.product?.unit ?? 'piece' as Unit,
  barcode: props.product?.barcode ?? '',
  is_decimal_qty: props.product?.is_decimal_qty ?? false,
  reorder_level: props.product?.reorder_level,
  max_stock: props.product?.max_stock,
  price: '',
  average_cost: '',
  min_price: '',
  opening_qty: undefined as number | undefined
})
const { busy: saving, error, run } = useAction()
const { busy: addingBrand, run: runBrand } = useAction()
const brandOpen = ref(false)
const brandTerm = ref('')

const categoryIcon = computed(() => categoryItems.value.find(item => item.value === form.category_id)?.icon ?? 'i-lucide-tags')
const brandItems = computed(() => brandPickerItems(brands.value, categories.value.find(c => c.id === form.category_id)))
const canAddBrand = computed(() => !!brandTerm.value.trim() && !findBrand(brandTerm.value))
const supplierItems = computed(() => {
  // The list has active suppliers only: keep showing the product's own one after it is turned off.
  const current = props.product?.preferred_supplier
  const all = current && !suppliers.value.some(s => s.id === current.id) ? [...suppliers.value, current] : suppliers.value

  return all.map(s => ({ label: s.name, value: s.id }))
})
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

function findBrand(name: string): Brand | undefined {
  const wanted = name.trim().toLowerCase()

  return brands.value.find(brand => brand.name.toLowerCase() === wanted)
}

/** "Create …" in the brand picker, put in the product's category. The list is reloaded even when it fails: someone else may have just added it. */
async function addBrand(term: string) {
  const added = await runBrand(() => api.post<Brand>('/brands', { name: term.trim(), category_ids: form.category_id ? [form.category_id] : [] }))
  await runBrand(reloadBrands)
  const brand = added ?? findBrand(term)
  if (brand) {
    form.brand_id = brand.id
    brandTerm.value = ''
    brandOpen.value = false
  }
}

function numberOrNull(value: string): number | null {
  return value === '' ? null : Number.parseFloat(value)
}

async function save() {
  // Cleared pickers hold `undefined`, which JSON leaves out: the server needs `null` to clear them.
  const details = {
    name: form.name,
    category_id: form.category_id ?? null,
    brand_id: form.brand_id ?? null,
    preferred_supplier_id: form.preferred_supplier_id ?? null,
    unit: form.unit,
    barcode: form.barcode || null,
    is_decimal_qty: form.is_decimal_qty,
    reorder_level: form.reorder_level ?? 0,
    max_stock: form.max_stock ?? 0
  }
  const current = props.product
  const product = await run(() => current
    ? api.patch<Product>(`/products/${current.id}`, details)
    : api.post<Product>('/products', {
        ...details,
        sku: form.sku,
        price: numberOrNull(form.price),
        average_cost: numberOrNull(form.average_cost),
        min_price: numberOrNull(form.min_price),
        opening_qty: form.opening_qty ?? null
      }))
  if (product && current) {
    toast.add({ title: `${product.sku} saved`, color: 'success', icon: 'i-lucide-check' })
    emit('saved', product)
  } else if (product) {
    const stockNote = product.qty_on_hand ? 'Opening stock posted.' : 'Add opening stock from Stock → Adjust.'
    const barcodeNote = form.barcode ? '' : ` Barcode ${product.barcode} assigned; print a label from the product.`
    toast.add({ title: `${product.sku} created`, description: stockNote + barcodeNote, color: 'success', icon: 'i-lucide-check' })
    emit('saved', product)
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
        :required="!product"
        :info="product ? 'Fixed once the product is created.' : 'Letters, numbers and dashes.'"
        :error="error?.field('sku')"
      >
        <UInput
          v-model="form.sku"
          class="w-full uppercase"
          :disabled="!!product"
          :autofocus="!product"
        />
      </UiField>
      <UiField
        label="Barcode"
        hint="optional"
        :info="product ? 'Scan the maker\'s barcode. Blank removes it.' : 'Scan the maker\'s barcode, or leave blank to get one.'"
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
        :autofocus="!!product"
      />
    </UFormField>
    <div class="grid items-end gap-3 sm:grid-cols-[3fr_2fr]">
      <UFormField
        label="Category"
        required
        :error="error?.field('category_id')"
      >
        <USelectMenu
          v-model="form.category_id"
          :items="categoryItems"
          value-key="value"
          :icon="categoryIcon"
          placeholder="Pick a category"
          :search-input="{ placeholder: 'Find category' }"
          :ui="{ content: 'max-h-[min(22rem,var(--reka-combobox-content-available-height,22rem))]' }"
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
    <UiField
      label="Brand"
      hint="optional"
      info="Brands of the chosen category come first. If yours isn't listed yet, type its name to create it."
      :error="error?.field('brand_id')"
    >
      <USelectMenu
        v-model="form.brand_id"
        v-model:open="brandOpen"
        v-model:search-term="brandTerm"
        :items="brandItems"
        value-key="value"
        placeholder="No brand"
        :search-input="{ placeholder: 'Find or type a new brand', maxlength: 120 }"
        :create-item="canAddBrand ? 'always' : false"
        :loading="addingBrand"
        clear
        class="w-full"
        @create="addBrand"
      />
    </UiField>
    <UCheckbox
      v-model="form.is_decimal_qty"
      label="Sold in fractions (wire per meter, nails per kilo)"
    />
    <div
      v-if="!product"
      class="grid grid-cols-2 items-end gap-3 sm:grid-cols-3"
    >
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
    <div
      v-if="!product"
      class="flex flex-col gap-2 rounded-xl bg-sand p-3"
    >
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
    <div
      class="grid grid-cols-2 items-end gap-3"
      :class="product ? '' : 'sm:grid-cols-3'"
    >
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
        v-if="!product"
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
      :error="error?.field('preferred_supplier_id')"
    >
      <USelectMenu
        v-model="form.preferred_supplier_id"
        :items="supplierItems"
        value-key="value"
        placeholder="None"
        :search-input="{ placeholder: 'Find supplier' }"
        clear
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
        :label="product ? 'Save product' : 'Create product'"
        color="primary"
        :loading="saving"
      />
    </div>
  </form>
</template>
