<script setup lang="ts">
import type { DashboardSummary } from '~/types/api'

definePageMeta({ permission: 'view-reports' })

const api = useApi()
const auth = useAuthStore()
const range = ref<'today' | 'week' | 'mtd'>('today')
const selectedBar = ref(6)

const { data, status } = await useAsyncData('dashboard', () => api.get<DashboardSummary>('/dashboard', { range: range.value }), { watch: [range] })

const ranges = [
  { value: 'today' as const, label: 'Today' },
  { value: 'week' as const, label: 'Last 7 days' },
  { value: 'mtd' as const, label: 'Month to date' }
]

const greeting = computed(() => {
  const hour = new Date().getHours()

  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
})
const max = computed(() => Math.max(1, ...(data.value?.daily.map(d => d.net) ?? [0])))
const chartLabel = computed(() => `Net sales by day: ${(data.value?.daily ?? []).map(d => `${d.label} ${peso(d.net)}`).join(', ')}`)
const kpis = computed(() => {
  const k = data.value?.kpis

  if (!k) return []

  return [
    { label: 'Net sales', value: peso(k.net_sales), sub: `${k.sales_count} sales · after discounts and returns`, to: '/reports/sales-summary', tone: 'default' as const },
    { label: 'Gross profit', value: peso(k.gross_profit), sub: `${percent(k.margin_pct)} gross margin · before expenses`, to: '/reports/gross-profit', tone: 'success' as const },
    { label: 'Inventory value', value: peso(k.inventory_value), sub: `At moving average cost · ${k.product_count} products`, to: '/reports/inventory-valuation', tone: 'default' as const },
    { label: 'Low or out of stock', value: `${k.low_count + k.out_count} products`, sub: `${k.low_count} below reorder level · ${k.out_count} out of stock`, to: '/stock', tone: k.low_count + k.out_count ? 'warning' as const : 'success' as const }
  ]
})
const TONE = { warning: 'warning', error: 'error', info: 'info' } as const
</script>

<template>
  <AppPagePanel :title="`${greeting}, ${auth.user?.name.split(' ')[0] ?? ''}`">
    <template #actions>
      <UiChipGroup
        v-model="range"
        :options="ranges"
        label="Period"
      />
    </template>

    <p class="-mt-2 text-muted">
      Main store · {{ data?.range_label }} · figures exclude VAT
    </p>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <NuxtLink
        v-for="kpi in kpis"
        :key="kpi.label"
        :to="kpi.to"
        class="flex min-h-32 flex-col gap-1.5 rounded-2xl bg-default p-5 ring ring-line hover:ring-secondary-500"
      >
        <span class="text-[15px] font-semibold text-muted">{{ kpi.label }}</span>
        <span class="font-display text-3xl font-extrabold">{{ kpi.value }}</span>
        <span
          class="text-sm"
          :class="{ 'text-success': kpi.tone === 'success', 'text-warning': kpi.tone === 'warning', 'text-muted': kpi.tone === 'default' }"
        >{{ kpi.sub }}</span>
      </NuxtLink>
    </div>

    <div class="grid gap-4 xl:grid-cols-[2fr_1fr]">
      <section class="flex flex-col gap-3 rounded-2xl bg-default p-5 ring ring-line">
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
          :aria-label="chartLabel"
          class="flex h-56 items-end gap-3 border-b border-line px-1"
        >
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
        <div class="flex gap-3 px-1">
          <span
            v-for="day in data?.daily ?? []"
            :key="day.date"
            class="flex-1 text-center text-sm text-muted"
          >{{ day.label }}</span>
        </div>
        <p class="text-sm text-muted">
          Today is still open, so its bar is lighter. Tap a day to see its total.
        </p>
      </section>

      <section class="flex flex-col gap-2 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="font-display text-xl font-bold">
          Needs your attention
        </h2>
        <UEmpty
          v-if="status !== 'pending' && !data?.attention.length"
          icon="i-lucide-circle-check"
          title="All clear"
          description="No overrides, damaged stock or late deliveries."
        />
        <NuxtLink
          v-for="(item, index) in data?.attention ?? []"
          :key="index"
          :to="item.link"
          class="flex min-h-11 items-start gap-3 border-b border-muted py-2.5"
        >
          <UBadge
            :label="item.tag"
            :color="TONE[item.tone]"
            variant="soft"
          />
          <span class="flex flex-col">
            <span class="text-[15px] font-semibold">{{ item.title }}</span>
            <span class="text-sm text-muted">{{ item.sub }}</span>
          </span>
        </NuxtLink>
      </section>
    </div>

    <div class="grid gap-4 xl:grid-cols-[2fr_1fr]">
      <section class="flex flex-col gap-2 rounded-2xl bg-default p-5 ring ring-line">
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
        <div class="overflow-x-auto">
          <table class="w-full min-w-[520px] text-[15px]">
            <thead>
              <tr class="border-b border-line text-left text-sm text-muted">
                <th class="py-2 font-semibold">
                  Product
                </th><th class="py-2 text-right font-semibold">
                  Available
                </th><th class="py-2 text-right font-semibold">
                  Reorder at
                </th><th class="py-2 text-right font-semibold">
                  On order
                </th><th class="py-2">
                  <span class="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in data?.reorder ?? []"
                :key="row.product_id"
                class="border-b border-muted"
              >
                <td class="py-2">
                  <div class="font-semibold">
                    {{ row.name }}
                  </div><div class="text-sm text-muted">
                    {{ row.sku }}
                  </div>
                </td>
                <td
                  class="py-2 text-right font-bold"
                  :class="row.available <= 0 ? 'text-error' : 'text-warning'"
                >
                  {{ qty(row.available, row.unit) }}
                </td>
                <td class="py-2 text-right">
                  {{ qty(row.reorder_level, row.unit) }}
                </td>
                <td class="py-2 text-right">
                  {{ row.on_order ? qty(row.on_order, row.unit) : 'None' }}
                </td>
                <td class="py-2 text-right">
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
        <section class="flex flex-col gap-1.5 rounded-2xl bg-default p-5 ring ring-line">
          <h2 class="mb-1 font-display text-xl font-bold">
            Collected today
          </h2>
          <div
            v-for="row in data?.collected_today.rows ?? []"
            :key="row.label"
            class="flex justify-between py-1 text-[15px]"
          >
            <span>{{ row.label }}</span><span class="font-semibold">{{ peso(row.amount) }}</span>
          </div>
          <div class="flex justify-between border-t border-line pt-2 font-bold">
            <span>Sales total incl. VAT</span><span>{{ peso(data?.collected_today.total) }}</span>
          </div>
        </section>
        <section class="flex flex-col gap-1.5 rounded-2xl bg-default p-5 ring ring-line">
          <h2 class="mb-1 font-display text-xl font-bold">
            Top sellers, last 7 days
          </h2>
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
  </AppPagePanel>
</template>
