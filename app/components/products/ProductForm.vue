<script setup lang="ts">
import type { Brand, PriceChange, Product, ProductRef, Unit } from '~/types/api'

/**
 * Add a product, or view and edit one when `product` is given: same sections, same field order.
 * Editing locks the SKU and the average cost (goods receipts set it), and stock changes go
 * through `adjust`. While adding, `open` asks for a product that looks the same instead. A new price is saved with the rest; the server logs it.
 * Levels and own prices are per store: of the picked store, or of every open store of the user.
 */
const props = defineProps<{ product?: Product }>()
const emit = defineEmits<{ saved: [product: Product], cancel: [], adjust: [], open: [product: ProductRef] }>()
/** Something typed that isn't saved yet. */
const dirty = defineModel<boolean>('dirty', { default: false })

const api = useApi()
const auth = useAuthStore()
const toast = useToast()
const { openStores, storeId, hasBranches } = useStores()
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
  price: props.product ? String(props.product.price) : '',
  average_cost: '',
  // Blank means "same as the selling price", when adding and when editing.
  min_price: props.product && props.product.min_price !== props.product.price ? String(props.product.min_price) : '',
  stocks: productStoreForms(openStores.value.filter(({ id }) => storeId.value === null || id === storeId.value), props.product)
})
const initial = { price: form.price, min_price: form.min_price, stocks: form.stocks.map(row => ({ ...row })), all: JSON.stringify(form) }
const isDirty = computed(() => JSON.stringify(form) !== initial.all)
const isNewPrice = computed(() => form.price !== initial.price || form.min_price !== initial.min_price)
watch(isDirty, (value) => {
  dirty.value = value
}, { immediate: true })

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

const canSeeProfit = computed(() => !props.product || auth.can('view-cost'))
const live = computed(() => {
  const price = parseAmount(form.price)
  const min = parseAmount(form.min_price)
  const cost = props.product ? props.product.average_cost ?? null : parseAmount(form.average_cost)
  const profit = price && cost ? price - cost : null

  return {
    rows: [
      { label: 'Profit / unit', value: profit === null ? '—' : peso(profit) },
      { label: 'Margin', value: profit === null || !price ? '—' : percent(profit / price * 100) },
      { label: 'Markup', value: profit === null || !cost ? '—' : percent(profit / cost * 100) }
    ],
    isLoss: profit !== null && profit < 0,
    ...priceNote(price, min, profit)
  }
})

/** One line under the prices: what is wrong first, otherwise what happens next. */
function priceNote(price: number | null, min: number | null, profit: number | null): { note: string, bad: boolean } {
  if (props.product && !(price && price > 0)) {
    return { note: 'Enter a price greater than 0.', bad: true }
  }
  if (profit !== null && profit < 0) {
    return { note: 'Selling price is below cost: every sale would lose money.', bad: true }
  }
  if (price && min && price < min) {
    return { note: 'Selling price is below the minimum price. Lower the minimum too if this is intended.', bad: true }
  }
  if (props.product) {
    const was = isNewPrice.value ? `Was ${peso(props.product.price)}, minimum ${peso(props.product.min_price)}. The change is logged with your name.` : ''

    return { note: was || (canSeeProfit.value && profit === null ? 'Profit shows once the first goods receipt sets the cost.' : ''), bad: false }
  }

  return {
    note: profit === null
      ? 'Enter cost and selling price to see profit, margin and markup.'
      : 'Cost is a starting estimate. The first goods receipt replaces it with the actual average cost.',
    bad: false
  }
}

const stock = computed(() => props.product
  ? [
      { label: 'On hand', value: qty(props.product.qty_on_hand) },
      { label: 'Reserved', value: qty(props.product.qty_reserved) },
      { label: 'Available', value: qty(props.product.qty_available) },
      { label: 'Damaged', value: qty(props.product.qty_damaged) }
    ]
  : [])

const normalPrice = computed(() => parseAmount(form.price) ? peso(parseAmount(form.price)) : '')

/** "12 piece on hand · 2 damaged", or that the store never had it. */
function inStoreText(id: number): string {
  const row = props.product?.stores?.find(({ store_id }) => store_id === id)
  if (!row?.is_stocked) return 'Not stocked here'

  return [`${qty(row.qty_on_hand, unitName.value)} on hand`, row.qty_reserved && `${qty(row.qty_reserved)} reserved`, row.qty_damaged && `${qty(row.qty_damaged)} damaged`].filter(Boolean).join(' · ')
}

function historyText(change: PriceChange): string {
  if (change.old_price === null) {
    return `Created at ${peso(change.new_price)}`
  }

  return change.old_price === change.new_price
    ? `Minimum ${peso(change.old_min_price)} → ${peso(change.new_min_price)}`
    : `${peso(change.old_price)} → ${peso(change.new_price)}`
}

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
    stocks: productStocksBody(form.stocks, initial.stocks, props.product)
  }
  const current = props.product
  const price = parseAmount(form.price)
  const minPrice = parseAmount(form.min_price)
  const newPrice = isNewPrice.value ? { price, min_price: minPrice ?? price ?? undefined } : {}
  const product = await run(() => current
    ? api.patch<Product>(`/products/${current.id}`, { ...details, ...newPrice })
    : api.post<Product>('/products', {
        ...details,
        sku: form.sku,
        price,
        average_cost: parseAmount(form.average_cost),
        min_price: minPrice
      }))
  if (product && current) {
    const [logged] = product.price_history ?? []
    // Of the normal price and of one in a store, the newest is named.
    const isRepriced = logged && current.price_history && logged.id !== current.price_history[0]?.id
    const description = isRepriced ? `Price${logged.store ? ` in ${logged.store.name}` : ''} ${peso(logged.new_price)}, minimum ${peso(logged.new_min_price)}. Logged as ${logged.number}.` : undefined
    toast.add({ title: `${product.sku} saved`, description, color: 'success', icon: 'i-lucide-check' })
    emit('saved', product)
  } else if (product) {
    const stockNote = product.qty_on_hand ? 'Opening stock posted.' : 'Add opening stock from Stock → Adjust.'
    const barcodeNote = form.barcode ? '' : ` Barcode ${product.barcode} assigned; print its label here.`
    toast.add({ title: `${product.sku} created`, description: stockNote + barcodeNote, color: 'success', icon: 'i-lucide-check' })
    emit('saved', product)
  }
}
</script>

<template>
  <form
    class="flex flex-col gap-7"
    novalidate
    @submit.prevent="save"
  >
    <UiFormSection title="Details">
      <div class="grid grid-cols-2 items-end gap-x-3 gap-y-5">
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
            @keydown.enter.prevent
          />
        </UiField>
      </div>
      <ProductsBarcodeCard
        v-if="product"
        :product="product"
        :code="form.barcode"
      />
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
      <ProductsSimilarProducts
        v-if="!product"
        :sku="form.sku"
        :name="form.name"
        :barcode="form.barcode"
        @open="found => emit('open', found)"
      />
      <div class="grid items-end gap-x-3 gap-y-5 sm:grid-cols-[3fr_2fr]">
        <UFormField
          label="Category"
          required
          :error="error?.field('category_id')"
        >
          <UiSearchSelect
            v-model="form.category_id"
            :items="categoryItems"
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
        <UiSearchSelect
          v-model="form.brand_id"
          v-model:open="brandOpen"
          v-model:search-term="brandTerm"
          :items="brandItems"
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
    </UiFormSection>

    <UiFormSection title="Pricing">
      <div
        class="grid grid-cols-2 items-end gap-x-3 gap-y-5 sm:grid-cols-3"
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
          v-if="product"
          label="Average cost"
          info="Set by goods receipts, freight included."
        >
          <UiRestricted>
            <UInput
              :model-value="product.average_cost == null ? '' : peso(product.average_cost)"
              placeholder="Not received"
              disabled
              class="w-full"
            />
          </UiRestricted>
        </UiField>
        <UiField
          v-else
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
        v-if="canSeeProfit || live.note"
        class="flex flex-col gap-2 rounded-md bg-default p-4 ring ring-line"
      >
        <div
          v-if="canSeeProfit"
          class="grid grid-cols-3 gap-2"
        >
          <div
            v-for="row in live.rows"
            :key="row.label"
          >
            <div class="text-xs font-semibold text-muted">
              {{ row.label }}
            </div>
            <div
              class="font-display text-lg font-bold"
              :class="live.isLoss ? 'text-error' : ''"
            >
              {{ row.value }}
            </div>
          </div>
        </div>
        <p
          v-if="live.note"
          class="text-sm"
          :class="live.bad ? 'text-error' : 'text-muted'"
        >
          {{ live.note }}
        </p>
      </div>
      <p
        v-if="product?.wholesale_price"
        class="text-sm text-muted"
      >
        Wholesale {{ peso(product.wholesale_price) }} from {{ qty(product.wholesale_min_qty, product.unit) }}
      </p>
      <UCollapsible v-if="product?.price_history?.length">
        <UButton
          :label="`Price history (${product.price_history.length})`"
          icon="i-lucide-history"
          trailing-icon="i-lucide-chevron-down"
          color="neutral"
          variant="ghost"
          class="group -ms-2.5"
          :ui="{ trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' }"
        />
        <template #content>
          <ul class="flex flex-col gap-1.5 pt-2">
            <li
              v-for="change in product.price_history"
              :key="change.id"
              class="flex justify-between gap-3 text-sm"
            >
              <span class="text-muted">{{ shortDate(change.created_at) }} · {{ change.user?.name }}<template v-if="change.store"> · {{ change.store.name }}</template></span>
              <span class="text-right font-semibold">{{ historyText(change) }}</span>
            </li>
          </ul>
        </template>
      </UCollapsible>
    </UiFormSection>

    <UiFormSection :title="hasBranches ? form.stocks.length > 1 ? 'Stock and price per store' : `Stock in ${form.stocks[0]?.name ?? 'your store'}` : 'Stock'">
      <template #heading>
        <UiStockBadge
          v-if="product"
          :status="product.stock_status"
        />
        <UButton
          v-if="product && auth.can('manage-stock')"
          label="Adjust stock"
          icon="i-lucide-sliders-horizontal"
          color="secondary"
          variant="outline"
          class="ms-auto"
          @click="emit('adjust')"
        />
      </template>
      <dl
        v-if="product"
        class="grid grid-cols-2 gap-3 rounded-md bg-default p-4 sm:grid-cols-4 ring ring-line"
      >
        <div
          v-for="tile in stock"
          :key="tile.label"
        >
          <dt class="text-xs font-semibold text-muted">
            {{ tile.label }}
          </dt>
          <dd class="font-display text-xl font-bold">
            {{ tile.value }}
          </dd>
        </div>
      </dl>
      <!-- One store: its fields straight in the box. Several: a card each, with what is there now. -->
      <div
        v-for="(row, index) in form.stocks"
        :key="row.store_id"
        :class="form.stocks.length > 1 ? 'flex flex-col gap-3 rounded-md bg-default p-4 ring ring-line' : ''"
      >
        <div
          v-if="form.stocks.length > 1"
          class="flex flex-wrap items-baseline justify-between gap-x-3"
        >
          <h4 class="font-semibold">
            {{ row.name }}
          </h4>
          <span
            v-if="product"
            class="text-sm text-muted"
          >{{ inStoreText(row.store_id) }}</span>
        </div>
        <ProductsStoreFields
          v-model="form.stocks[index]!"
          :unit-name="unitName"
          :step="qtyStep"
          :is-new="!product"
          :can-price="hasBranches"
          :normal-price="normalPrice"
          :error-of="field => error?.field(`stocks.${index}.${field}`)"
        />
      </div>
      <UFormField
        v-if="supplierItems.length"
        label="Usual supplier"
        hint="optional"
        :error="error?.field('preferred_supplier_id')"
      >
        <UiSearchSelect
          v-model="form.preferred_supplier_id"
          :items="supplierItems"
          placeholder="None"
          :search-input="{ placeholder: 'Find supplier' }"
          clear
          class="w-full"
        />
      </UFormField>
    </UiFormSection>

    <!-- Stays in view while the form scrolls; the negative offsets cancel the panel's own padding. -->
    <div class="sticky -bottom-4 z-10 -mx-4 -mb-4 flex justify-end gap-2 border-t border-default bg-default px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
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
        :disabled="!!product && !isDirty"
      />
    </div>
  </form>
</template>
