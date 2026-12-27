<script setup lang="ts">
import type { Category, Customer, HeldSale, Paginated, Product, Sale } from '~/types/api'

definePageMeta({ layout: false, permission: 'use-pos' })

const api = useApi()
const toast = useToast()
const { run } = useAction({ toastErrors: true })
const auth = useAuthStore()
const pos = usePosStore()
const { load: loadSettings } = useStoreSettings()

const products = ref<Product[]>([])
const categories = ref<Category[]>([])
const category = ref<number | 'all'>('all')
const search = ref('')
const held = ref<HeldSale[]>([])

const lineSheet = reactive({ open: false, product: null as Product | null, qty: 0, discount: 0, isNew: true })
const payOpen = ref(false)
const doneOpen = ref(false)
const customerOpen = ref(false)
const heldOpen = ref(false)
const clearOpen = ref(false)
const lastSale = ref<Sale | null>(null)
const pinOpen = ref(false)
/** Phones show the products or the cart, not both. An emptied cart goes back to the products. */
const isCartShown = ref(false)
watch(() => pos.isEmpty, (isEmpty) => {
  if (isEmpty) {
    isCartShown.value = false
  }
})

async function loadProducts() {
  products.value = (await api.get<Paginated<Product>>('/products', { is_active: 1, per_page: 500 })).data
}

async function loadHeld() {
  held.value = await api.get<HeldSale[]>('/held-sales')
}

onMounted(async () => {
  const [, cats, customers] = await Promise.all([
    loadProducts(),
    api.get<Category[]>('/categories'),
    api.get<Paginated<Customer>>('/customers', { per_page: 1 }),
    loadHeld(),
    loadSettings()
  ])
  categories.value = cats
  const walkIn = customers.data.find(customer => customer.is_system) ?? null
  pos.walkIn = walkIn
  if (!pos.customer) {
    pos.customer = walkIn
  }
})

const categoryOptions = computed(() => [
  { value: 'all' as const, label: 'All', icon: 'i-lucide-layout-grid' },
  ...categories.value.map(c => ({ value: c.id, label: c.name, icon: c.icon ?? DEFAULT_CATEGORY_ICON }))
])

const shown = computed(() => {
  const term = search.value.trim().toLowerCase()

  return products.value.filter(product =>
    (category.value === 'all' || product.category_id === category.value)
    && (!term || product.name.toLowerCase().includes(term) || product.sku.toLowerCase().includes(term) || product.brand?.name.toLowerCase().includes(term) || product.barcode === term))
})

function tile(product: Product) {
  const out = product.qty_available <= 0
  const low = !out && product.qty_available < product.reorder_level

  return {
    badge: out ? 'Out of stock' : `${low ? 'Low · ' : ''}${qty(product.qty_available, product.unit)}`,
    badgeColor: out ? 'error' as const : low ? 'warning' as const : 'success' as const,
    out
  }
}

function openLine(product: Product) {
  const line = pos.lines.find(l => l.product.id === product.id)
  Object.assign(lineSheet, { open: true, product, qty: line?.qty ?? 0, discount: line?.discount_pct ?? 0, isNew: !line })
}

async function tap(product: Product) {
  if (product.is_decimal_qty) {
    openLine(product)

    return
  }
  await pos.addOne(product)
}

async function onScan() {
  const term = search.value.trim().toLowerCase()
  const exact = products.value.find(p => p.sku.toLowerCase() === term || p.barcode === term)
  const hit = exact ?? (shown.value.length === 1 ? shown.value[0] : undefined)

  if (hit) {
    search.value = ''
    await tap(hit)
  }
}

async function hold() {
  if (!pos.customer) {
    return
  }
  const customerId = pos.customer.id
  await run(async () => {
    const result = await api.post<HeldSale>('/held-sales', { customer_id: customerId, lines: pos.payload })
    toast.add({ title: `Sale held as ${result.number}`, description: 'Its quantities are reserved until end of day.', color: 'neutral', icon: 'i-lucide-pause' })
    pos.clear()
    await Promise.all([loadHeld(), loadProducts()])
  })
}

function onPaid(sale: Sale) {
  lastSale.value = sale
  doneOpen.value = true
}

async function nextSale() {
  pos.clear()
  await loadProducts()
}

watch(() => pos.pending, (pending) => {
  pinOpen.value = pending !== null
})

watch(() => pos.notice, (notice) => {
  if (notice) {
    toast.add({ title: notice.text, color: notice.tone === 'error' ? 'error' : 'neutral', icon: notice.tone === 'error' ? 'i-lucide-circle-alert' : 'i-lucide-shield-check' })
    pos.notice = null
  }
})

function lineTag(productId: number): { text: string, warn: boolean } | null {
  const line = pos.quoteLine(productId)

  if (!line) {
    return null
  }
  const parts: string[] = []
  if (line.is_wholesale) parts.push(`Wholesale price from ${qty(line.wholesale_min_qty, line.unit)}`)
  if (line.discount_pct) parts.push(`${line.discount_pct}% off`)
  if (line.is_over_stock) parts.push('Over stock (authorized)')

  return parts.length ? { text: parts.join(' · '), warn: line.is_over_stock } : null
}

const overrideReasons = ['Bulk or regular buyer', 'Price match', 'Damaged packaging', 'Stock count is wrong']
</script>

<template>
  <NuxtLayout name="counter">
    <template #actions>
      <UButton
        icon="i-lucide-pause"
        color="secondary"
        class="min-h-10 bg-secondary-700 hover:bg-secondary-400"
        @click="heldOpen = true"
      >
        <span class="whitespace-nowrap"><span class="max-md:sr-only">Held · </span>{{ held.length }}</span>
      </UButton>
    </template>

    <div class="grid h-full grid-cols-1 gap-3 p-3 md:grid-cols-[minmax(0,1fr)_360px] lg:grid-cols-[minmax(0,1fr)_440px]">
      <section
        class="flex min-h-0 flex-col gap-3"
        :class="isCartShown ? 'max-md:hidden' : ''"
      >
        <UInput
          v-model="search"
          icon="i-lucide-scan-barcode"
          placeholder="Scan a barcode or type a name, brand or SKU, then Enter"
          size="xl"
          class="w-full"
          :ui="{ base: 'h-14 text-lg' }"
          aria-label="Search or scan products"
          autofocus
          @keydown.enter.prevent="onScan"
        />
        <UiChipGroup
          v-model="category"
          :options="categoryOptions"
          label="Categories"
          scroll
          class="shrink-0"
        />
        <div class="min-h-0 flex-1 overflow-y-auto">
          <UEmpty
            v-if="!shown.length"
            icon="i-lucide-package-search"
            title="No products match"
            description="Check the spelling or scan again."
            class="m-px"
          />
          <div class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2 lg:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
            <button
              v-for="product in shown"
              :key="product.id"
              type="button"
              class="flex min-h-32 flex-col justify-between gap-2 rounded-2xl border border-line p-3 text-left transition-colors hover:border-secondary-500 active:bg-secondary-100"
              :class="tile(product).out ? 'bg-sand' : 'bg-default'"
              :aria-label="`Add ${product.name}${product.brand ? ` by ${product.brand.name}` : ''}, ${peso(product.price)} per ${product.unit}`"
              @click="tap(product)"
            >
              <span class="flex flex-col gap-0.5">
                <span class="line-clamp-2 text-[15px] leading-snug font-semibold">{{ product.name }}</span>
                <span
                  v-if="product.brand"
                  class="line-clamp-1 text-sm text-muted"
                >{{ product.brand.name }}</span>
              </span>
              <span class="flex flex-col gap-1.5">
                <span class="font-display text-lg font-bold">{{ peso(product.price) }} <span class="text-sm font-normal text-muted">/ {{ product.unit }}</span></span>
                <UBadge
                  :label="tile(product).badge"
                  :color="tile(product).badgeColor"
                  variant="soft"
                  class="self-start"
                />
              </span>
            </button>
          </div>
        </div>
        <UButton
          color="primary"
          size="xl"
          icon="i-lucide-shopping-cart"
          class="h-14 shrink-0 justify-start text-lg md:hidden"
          :disabled="pos.isEmpty"
          @click="isCartShown = true"
        >
          <span class="flex-1 text-left">{{ pos.isEmpty ? 'Cart is empty' : `View cart · ${pos.lines.length}` }}</span>
          <span>{{ peso(pos.quote?.total) }}</span>
        </UButton>
      </section>

      <aside
        class="flex min-h-0 flex-col rounded-2xl bg-default ring ring-line"
        :class="isCartShown ? '' : 'max-md:hidden'"
      >
        <UButton
          label="Add more products"
          icon="i-lucide-arrow-left"
          color="secondary"
          variant="ghost"
          class="min-h-12 justify-start px-4 md:hidden"
          @click="isCartShown = false"
        />
        <button
          type="button"
          class="flex min-h-16 items-center gap-3 border-b border-line px-4 text-left hover:bg-sand"
          @click="customerOpen = true"
        >
          <UIcon
            name="i-lucide-user-round"
            class="size-6 text-secondary-500"
          />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-xs font-semibold text-muted">Customer</span>
            <span class="truncate font-semibold">{{ pos.customer?.name ?? 'Walk-in Customer' }}</span>
          </span>
          <span class="text-sm font-semibold text-secondary-500">Change</span>
        </button>

        <div class="min-h-0 flex-1 overflow-y-auto">
          <div
            v-if="pos.isEmpty"
            class="flex min-h-full p-3"
          >
            <UEmpty
              icon="i-lucide-shopping-cart"
              title="Cart is empty"
              description="Tap a product or scan a barcode."
              class="flex-1"
            />
          </div>
          <ul class="divide-y divide-default">
            <li
              v-for="line in pos.lines"
              :key="line.product.id"
              class="flex items-center gap-2 px-3 py-2"
            >
              <button
                type="button"
                class="flex min-h-12 min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-lg border border-line bg-sand px-3 py-1.5 text-left transition-colors hover:border-secondary-500 hover:bg-secondary-50 focus-visible:outline-2 focus-visible:outline-secondary-500 active:bg-secondary-100"
                @click="openLine(line.product)"
              >
                <span class="flex items-start justify-between gap-3">
                  <span class="min-w-0 font-semibold max-sm:line-clamp-2 sm:truncate">{{ line.product.name }}</span>
                  <span class="flex shrink-0 items-center gap-1 text-sm leading-6 font-semibold text-secondary-500">
                    <UIcon
                      name="i-lucide-pencil"
                      class="size-4"
                    />
                    Edit
                  </span>
                </span>
                <span class="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span class="text-sm text-muted">{{ qty(line.qty, line.product.unit) }} × {{ peso(pos.quoteLine(line.product.id)?.unit_price ?? line.product.price) }}</span>
                  <span class="ms-auto font-bold">{{ peso(pos.quoteLine(line.product.id)?.line_total) }}</span>
                </span>
                <span
                  v-if="lineTag(line.product.id)"
                  class="text-xs font-semibold"
                  :class="lineTag(line.product.id)?.warn ? 'text-warning' : 'text-success'"
                >{{ lineTag(line.product.id)?.text }}</span>
              </button>
              <template v-if="!line.product.is_decimal_qty">
                <UButton
                  icon="i-lucide-minus"
                  :aria-label="`One less ${line.product.name}`"
                  color="neutral"
                  variant="outline"
                  square
                  class="size-12 justify-center"
                  @click="pos.setLine(line.product, line.qty - 1, line.discount_pct)"
                />
                <UButton
                  icon="i-lucide-plus"
                  :aria-label="`One more ${line.product.name}`"
                  color="neutral"
                  variant="outline"
                  square
                  class="size-12 justify-center"
                  @click="pos.setLine(line.product, line.qty + 1, line.discount_pct)"
                />
              </template>
            </li>
          </ul>
        </div>

        <div
          class="flex flex-col gap-1.5 border-t border-line px-4 py-3 text-[15px]"
          :class="pos.quoting ? 'opacity-60' : ''"
        >
          <div class="flex justify-between">
            <span class="text-muted">Subtotal · {{ pos.lines.length }} line(s)</span><span>{{ peso(pos.quote?.subtotal) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">Discounts</span><span>{{ pos.quote?.discount_total ? peso(-pos.quote.discount_total) : peso(0) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">VAT {{ pos.quote?.vat_rate ?? 12 }}%{{ pos.quote?.is_vat_inclusive ? ' (included)' : '' }}</span><span>{{ peso(pos.quote?.vat_total) }}</span>
          </div>
          <div class="flex items-baseline justify-between pt-1">
            <span class="font-display text-xl font-bold">Total</span>
            <span class="font-display text-3xl font-extrabold">{{ peso(pos.quote?.total) }}</span>
          </div>
        </div>

        <div class="grid grid-cols-[auto_auto_1fr] gap-2 border-t border-line p-3">
          <UButton
            label="Hold"
            icon="i-lucide-pause"
            color="secondary"
            variant="outline"
            size="xl"
            class="h-14"
            :ui="{ leadingIcon: 'max-lg:hidden' }"
            :disabled="pos.isEmpty"
            @click="hold"
          />
          <UButton
            label="Clear"
            icon="i-lucide-x"
            color="error"
            variant="outline"
            size="xl"
            class="h-14"
            :ui="{ leadingIcon: 'max-lg:hidden' }"
            :disabled="pos.isEmpty"
            @click="clearOpen = true"
          />
          <UButton
            :label="`Pay ${peso(pos.quote?.total)}`"
            color="primary"
            size="xl"
            class="h-14 text-lg"
            :disabled="pos.isEmpty || pos.quoting || !pos.quote || pos.pending !== null"
            @click="payOpen = true"
          />
        </div>
      </aside>
    </div>

    <PosLineSheet
      v-model:open="lineSheet.open"
      :product="lineSheet.product"
      :current-qty="lineSheet.qty"
      :discount-pct="lineSheet.discount"
      :is-new="lineSheet.isNew"
      @commit="(q, d) => lineSheet.product && pos.setLine(lineSheet.product, q, d)"
      @remove="lineSheet.product && pos.setLine(lineSheet.product, 0)"
    />
    <AppOwnerPinModal
      v-model:open="pinOpen"
      title="Owner authorization"
      :requirements="pos.pending?.requirements ?? []"
      :reasons="overrideReasons"
      @authorized="pos.approvePending"
      @cancel="pos.cancelPending"
    />
    <PosPaySheet
      v-model:open="payOpen"
      @paid="onPaid"
    />
    <PosDoneSheet
      v-model:open="doneOpen"
      :sale="lastSale"
      @next="nextSale"
    />
    <PosCustomerSheet
      v-model:open="customerOpen"
      @pick="pos.setCustomer"
    />
    <PosHeldSheet
      v-model:open="heldOpen"
      :items="held"
      @changed="() => { loadHeld(); loadProducts() }"
    />
    <UModal
      v-model:open="clearOpen"
      title="Clear this sale?"
      description="All lines are removed. Nothing is saved."
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Keep the sale"
            color="neutral"
            variant="outline"
            size="xl"
            @click="clearOpen = false"
          />
          <UButton
            label="Clear sale"
            color="error"
            size="xl"
            @click="pos.clear(); clearOpen = false"
          />
        </div>
      </template>
    </UModal>
    <span
      class="sr-only"
      aria-live="polite"
    >{{ auth.user?.name }} at the counter</span>
  </NuxtLayout>
</template>
