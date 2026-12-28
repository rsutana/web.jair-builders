<script setup lang="ts">
import type { DashboardSummary } from '~/types/api'

definePageMeta({ permission: 'view-reports' })

const api = useApi()
const auth = useAuthStore()
const range = ref<'today' | 'week' | 'mtd'>('today')
const selectedBar = ref(6)
const { store, canPick, pick } = useStores()

const { data, status, refresh } = useAsyncData('dashboard', () => api.get<DashboardSummary>('/dashboard', { range: range.value }), { watch: [range] })

/** Nothing to show yet; another period keeps the figures on screen until the new ones are there. */
const isFirstLoad = computed(() => !data.value)

// Same icons as the date filter on /sales.
const ranges = [
  { value: 'today' as const, label: 'Today', icon: 'i-lucide-sun' },
  { value: 'week' as const, label: 'Last 7 days', icon: 'i-lucide-calendar-range' },
  { value: 'mtd' as const, label: 'Month to date', icon: 'i-lucide-calendar-days' }
]

const greeting = computed(() => {
  const hour = new Date().getHours()

  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
})
const seesCost = computed(() => auth.can('view-cost'))
const max = computed(() => Math.max(1, ...(data.value?.daily.map(d => d.net) ?? [0])))
const chartLabel = computed(() => `Net sales by day: ${(data.value?.daily ?? []).map(d => `${d.label} ${peso(d.net)}`).join(', ')}`)
const kpis = computed(() => {
  const k = data.value?.kpis

  if (!k) return []

  // Same icons as the reports they open.
  return [
    { label: 'Net sales', icon: 'i-lucide-receipt-text', value: peso(k.net_sales), sub: `${k.sales_count} sales · after discounts and returns`, to: '/reports/sales-summary', tone: 'default' as const },
    { label: 'Gross profit', icon: 'i-lucide-trending-up', value: peso(k.gross_profit), needsCost: true, sub: `${percent(k.margin_pct)} gross margin · before expenses`, to: '/reports/gross-profit', tone: 'success' as const },
    { label: 'Inventory value', icon: 'i-lucide-warehouse', value: peso(k.inventory_value), needsCost: true, sub: `At moving average cost · ${k.product_count} products`, to: '/reports/inventory-valuation', tone: 'default' as const },
    {
      label: 'Low or out of stock',
      icon: 'i-lucide-package-minus',
      value: `${k.low_count + k.out_count} products`,
      sub: '',
      // Each count opens the list of those products; the rest of the card shows the lowest stock first.
      links: [
        { label: `${k.low_count} below reorder level`, to: k.low_count ? '/stock/onhand?filter=low' : undefined },
        { label: `${k.out_count} out of stock`, to: k.out_count ? '/stock/onhand?filter=out' : undefined }
      ],
      to: '/stock/onhand?sort=qty_on_hand',
      tone: k.low_count + k.out_count ? 'warning' as const : 'success' as const
    }
  ].map(kpi => kpi.needsCost && !seesCost.value ? { ...kpi, to: undefined, sub: '', tone: 'default' as const } : kpi)
})
/** The card shows the first few; the modal lists every item. */
const ATTENTION_SHOWN = 4
const attention = computed(() => data.value?.attention ?? [])
const attentionOpen = ref(false)
</script>

<template>
  <AppPagePanel :title="`${greeting}, ${auth.user?.name.split(' ')[0] ?? ''}`">
    <template #actions>
      <UiChipGroup
        v-model="range"
        :options="ranges"
        label="Period"
        scroll
        class="max-sm:*:flex-1 max-sm:*:justify-center max-sm:[&_.iconify]:hidden"
      />
    </template>

    <p class="-mt-2 text-muted">
      <template v-if="canPick">
        {{ store?.name ?? 'All stores' }} ·
      </template>
      <template v-if="data">
        {{ data.range_label }} · figures exclude VAT
      </template>
      <USkeleton
        v-else-if="status !== 'error'"
        aria-hidden="true"
        class="inline-block h-4 w-56 align-middle"
      />
    </p>

    <UiLoadError
      v-if="status === 'error'"
      title="The dashboard could not be loaded"
      @retry="refresh()"
    />
    <template v-else>
      <DashboardKpiSkeleton v-if="isFirstLoad" />
      <div
        v-else
        class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        <!-- The label's link covers the whole card, so a card can hold more links above it. -->
        <div
          v-for="kpi in kpis"
          :key="kpi.label"
          class="@container relative flex min-h-32 flex-col gap-1.5 rounded-2xl bg-default p-4 ring sm:p-5 ring-line"
          :class="{ 'hover:ring-secondary-500': kpi.to }"
        >
          <span class="mb-1 flex gap-2.5 max-sm:flex-col sm:items-center">
            <UiStatIcon
              :name="kpi.icon"
              :tone="kpi.tone"
            />
            <span
              v-if="!kpi.to"
              class="text-[15px] font-semibold text-muted"
            >{{ kpi.label }}</span>
            <NuxtLink
              v-else
              :to="kpi.to"
              class="text-[15px] font-semibold text-muted outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-secondary-500"
            >{{ kpi.label }}</NuxtLink>
          </span>
          <UiRestricted v-if="kpi.needsCost && !seesCost" />
          <span
            v-else
            class="font-display text-lg font-extrabold @[200px]:text-3xl"
          >{{ kpi.value }}</span>
          <span
            class="text-sm"
            :class="{ 'text-success': kpi.tone === 'success', 'text-warning': kpi.tone === 'warning', 'text-muted': kpi.tone === 'default' }"
          >
            <span
              v-if="kpi.links"
              class="-my-3 flex flex-wrap gap-x-4"
            >
              <template
                v-for="link in kpi.links"
                :key="link.label"
              >
                <NuxtLink
                  v-if="link.to"
                  :to="link.to"
                  class="relative z-10 inline-flex min-h-11 items-center rounded-md underline underline-offset-4 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-secondary-500"
                >{{ link.label }}</NuxtLink>
                <span
                  v-else
                  class="inline-flex min-h-11 items-center"
                >{{ link.label }}</span>
              </template>
            </span>
            <template v-else>{{ kpi.sub }}</template>
          </span>
        </div>
      </div>

      <section
        v-if="data?.by_store.length"
        class="flex flex-col gap-2 rounded-2xl bg-default p-4 ring ring-line sm:p-5"
      >
        <h2 class="font-display text-xl font-bold">
          By store
        </h2>
        <table class="w-full text-[15px]">
          <thead>
            <tr class="border-b border-line text-left text-sm text-muted *:py-2 *:font-semibold *:not-first:ps-3 *:not-first:text-right">
              <th class="w-full md:w-auto">
                Store
              </th><th>
                Net sales
              </th><th class="max-md:hidden">
                Gross profit
              </th><th class="max-md:hidden">
                Sales
              </th><th class="max-md:hidden">
                Stock value
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in data.by_store"
              :key="row.store_id"
              class="border-b border-muted last:border-b-0 *:not-first:ps-3 *:not-first:text-right"
            >
              <td class="py-1">
                <UButton
                  :label="row.store"
                  color="secondary"
                  variant="link"
                  class="px-0 text-left font-semibold"
                  :ui="{ label: 'whitespace-normal' }"
                  :aria-label="`Show only ${row.store}`"
                  @click="pick(row.store_id)"
                />
                <span class="block pb-1 text-sm text-muted md:hidden">{{ row.sales }} sales<template v-if="seesCost"> · profit {{ peso(row.profit) }}<br>Stock {{ peso(row.stock_value) }}</template></span>
              </td>
              <td class="font-bold whitespace-nowrap">
                {{ peso(row.net) }}
              </td>
              <td class="max-md:hidden">
                <UiRestricted>{{ peso(row.profit) }}</UiRestricted>
              </td>
              <td class="max-md:hidden">
                {{ row.sales }}
              </td>
              <td class="max-md:hidden">
                <UiRestricted>{{ peso(row.stock_value) }}</UiRestricted>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <div class="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <section class="flex flex-col gap-3 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="font-display text-xl font-bold">
              Net sales, last 7 days
            </h2>
            <span
              v-if="data?.daily[selectedBar]"
              class="text-muted"
            >{{ data.daily[selectedBar]?.label }}: {{ peso(data.daily[selectedBar]?.net) }}</span>
          </div>
          <div
            role="img"
            :aria-label="isFirstLoad ? 'Net sales by day, loading' : chartLabel"
            class="flex h-56 items-end gap-1.5 border-b sm:gap-3 border-line px-1"
          >
            <template v-if="isFirstLoad">
              <USkeleton
                v-for="(height, index) in ['h-1/2', 'h-2/3', 'h-2/5', 'h-3/4', 'h-3/5', 'h-4/5', 'h-1/3']"
                :key="index"
                aria-hidden="true"
                class="mx-auto max-w-16 flex-1 rounded-b-none"
                :class="height"
              />
            </template>
            <button
              v-for="(day, index) in data?.daily ?? []"
              :key="day.date"
              type="button"
              :aria-label="`${day.label}, ${peso(day.net)}`"
              class="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              @click="selectedBar = index"
            >
              <span
                class="text-xs font-bold"
                :class="selectedBar === index ? 'visible' : 'invisible'"
              >₱{{ (day.net / 1000).toFixed(1) }}k</span>
              <span
                class="w-full max-w-16 rounded-t-lg"
                :class="day.is_today ? (selectedBar === index ? 'bg-primary-600' : 'bg-primary-300') : (selectedBar === index ? 'bg-secondary-800' : 'bg-secondary-500')"
                :style="{ height: `${Math.max(2, Math.round(day.net / max * 190))}px` }"
              />
            </button>
          </div>
          <div class="flex min-h-4 gap-1.5 px-1 sm:min-h-5 sm:gap-3">
            <span
              v-for="day in data?.daily ?? []"
              :key="day.date"
              class="flex-1 text-center text-xs text-muted sm:text-sm"
            >{{ day.label }}</span>
          </div>
          <p class="text-sm text-muted">
            Today is still open, so its bar is lighter. Tap a day to see its total.
          </p>
        </section>

        <section class="flex flex-col gap-2 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
          <h2 class="font-display text-xl font-bold">
            Needs your attention
          </h2>
          <UiListSkeleton
            v-if="isFirstLoad"
            look="line"
          />
          <UEmpty
            v-else-if="!attention.length"
            icon="i-lucide-circle-check"
            title="All clear"
            description="No overrides, damaged stock or late deliveries."
          />
          <DashboardAttentionList
            v-if="attention.length"
            :items="attention.slice(0, ATTENTION_SHOWN)"
          />
          <UButton
            v-if="attention.length > ATTENTION_SHOWN"
            :label="`View all ${attention.length}`"
            trailing-icon="i-lucide-arrow-right"
            color="neutral"
            variant="outline"
            block
            class="mt-auto"
            @click="attentionOpen = true"
          />
        </section>
      </div>

      <div class="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <section class="flex flex-col gap-2 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
          <div class="flex items-baseline justify-between">
            <h2 class="font-display text-xl font-bold">
              Reorder alerts
            </h2>
            <UButton
              to="/stock"
              label="Stock on hand →"
              variant="link"
              color="secondary"
            />
          </div>
          <UiListSkeleton
            v-if="isFirstLoad"
            look="line"
            :rows="5"
          />
          <div
            v-else
            class="overflow-x-auto"
          >
            <table class="w-full text-[15px]">
              <thead>
                <tr class="border-b border-line text-left text-sm text-muted">
                  <th class="w-full py-2 md:w-auto font-semibold">
                    Product
                  </th><th class="py-2 text-right font-semibold">
                    Available
                  </th><th class="py-2 text-right font-semibold max-md:hidden">
                    Reorder at
                  </th><th class="py-2 text-right font-semibold max-md:hidden">
                    On order
                  </th><th class="py-2">
                    <span class="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in data?.reorder ?? []"
                  :key="`${row.product_id}-${row.store?.id}`"
                  class="border-b border-muted"
                >
                  <td class="py-2">
                    <div class="font-semibold">
                      {{ row.name }}
                    </div><div class="text-sm text-muted">
                      {{ row.sku }}<template v-if="row.store">
                        · {{ row.store.name }}
                      </template><span class="md:hidden"> · reorder at {{ qty(row.reorder_level, row.unit) }}</span>
                    </div>
                  </td>
                  <td
                    class="py-2 ps-3 text-right font-bold whitespace-nowrap"
                    :class="row.available <= 0 ? 'text-error' : 'text-warning'"
                  >
                    {{ qty(row.available, row.unit) }}
                  </td>
                  <td class="py-2 text-right max-md:hidden">
                    {{ qty(row.reorder_level, row.unit) }}
                  </td>
                  <td class="py-2 text-right max-md:hidden">
                    {{ row.on_order ? qty(row.on_order, row.unit) : 'None' }}
                  </td>
                  <td class="py-2 ps-3 text-right">
                    <UButton
                      to="/purchasing"
                      :label="row.on_order ? 'Receive' : 'Create PO'"
                      color="neutral"
                      variant="outline"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <div class="flex flex-col gap-4">
          <section class="flex flex-col gap-1.5 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
            <h2 class="mb-1 font-display text-xl font-bold">
              Collected today
            </h2>
            <UiListSkeleton
              v-if="isFirstLoad"
              look="line"
              :rows="3"
            />
            <div
              v-for="row in data?.collected_today.rows ?? []"
              :key="row.label"
              class="flex justify-between py-1 text-[15px]"
            >
              <span>{{ row.label }}</span><span class="font-semibold">{{ peso(row.amount) }}</span>
            </div>
            <div
              v-if="data"
              class="flex justify-between border-t border-line pt-2 font-bold"
            >
              <span>Sales total incl. VAT</span><span>{{ peso(data.collected_today.total) }}</span>
            </div>
          </section>
          <section class="flex flex-col gap-1.5 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
            <h2 class="mb-1 font-display text-xl font-bold">
              Top sellers, last 7 days
            </h2>
            <UiListSkeleton
              v-if="isFirstLoad"
              look="line"
              :rows="5"
            />
            <div
              v-for="(row, index) in data?.top_sellers ?? []"
              :key="row.name"
              class="flex gap-2.5 py-1 text-[15px]"
            >
              <span class="w-5 text-muted">{{ index + 1 }}</span><span class="flex-1">{{ row.name }}</span><span class="font-semibold">{{ peso(row.net) }}</span>
            </div>
          </section>
        </div>
      </div>
    </template>

    <UModal
      v-model:open="attentionOpen"
      title="Needs your attention"
      :description="`${attention.length} items. Open one to settle it.`"
    >
      <template #body>
        <DashboardAttentionList :items="attention" />
      </template>
    </UModal>
  </AppPagePanel>
</template>
