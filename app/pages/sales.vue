<script setup lang="ts">
import type { Paginated, Sale, SaleDisplayStatus, SaleReturn } from '~/types/api'

definePageMeta({ layout: false, permission: 'view-own-sales' })

type Day = 'today' | 'yesterday' | 'week' | 'month'

const api = useApi()
const auth = useAuthStore()
const toast = useToast()
const print = usePrintWindow()
const { load: loadSettings } = useStoreSettings()
const day = ref<Day>('today')
const search = ref('')
const debounced = refDebounced(search, 300)
const page = ref(1)
const selected = ref<Sale | null>(null)
const view = ref<'detail' | 'return'>('detail')
const voidOpen = ref(false)
/** Below lg the list and the sale take turns; a sale opens only when tapped. */
const isSaleShown = ref(false)

watch([day, debounced], () => {
  page.value = 1
})

const { data: list, status, refresh } = await useAsyncData('sales-list', () => api.get<Paginated<Sale>>('/sales', {
  day: day.value,
  search: debounced.value || undefined,
  page: page.value,
  per_page: 50
}), { watch: [day, debounced, page] })

const listBox = useTemplateRef<HTMLElement>('listBox')
watch([day, debounced, page], () => listBox.value?.scrollTo({ top: 0 }))

onMounted(loadSettings)

const days = [
  { value: 'today' as const, label: 'Today', icon: 'i-lucide-sun' },
  { value: 'yesterday' as const, label: 'Yesterday', icon: 'i-lucide-history' },
  { value: 'week' as const, label: 'This week', icon: 'i-lucide-calendar-range' },
  { value: 'month' as const, label: 'This month', icon: 'i-lucide-calendar-days' }
]

const STATUS: Record<SaleDisplayStatus, { label: string, color: 'success' | 'warning' | 'error' | 'info' }> = {
  paid: { label: 'Paid', color: 'success' },
  on_account: { label: 'On account', color: 'info' },
  partly_returned: { label: 'Partly returned', color: 'warning' },
  returned: { label: 'Returned', color: 'warning' },
  voided: { label: 'Voided', color: 'error' }
}

function pick(sale: Sale) {
  isSaleShown.value = true
  open(sale)
}

async function open(sale: Sale) {
  view.value = 'detail'
  selected.value = sale
  selected.value = await api.get<Sale>(`/sales/${sale.id}`)
}

watch(list, (value) => {
  if (!selected.value && value?.data[0]) {
    open(value.data[0])
  }
}, { immediate: true })

function onVoided(sale: Sale, number: string) {
  toast.add({ title: 'Sale voided', description: `${sale.number} · logged as ${number}. All items are back in stock; reverse the payment with the customer now.`, color: 'success', icon: 'i-lucide-check', duration: 8000 })
  selected.value = { ...selected.value!, ...sale }
  refresh()
}

function onReturned(sale: Sale, saleReturn: SaleReturn, number: string) {
  toast.add({ title: `Refund done · ${number}`, description: `${peso(saleReturn.refund_total)} · ${saleReturn.refund_method_label}. Linked to ${sale.number}.`, color: 'success', icon: 'i-lucide-check', duration: 8000 })
  selected.value = sale
  view.value = 'detail'
  refresh()
}
</script>

<template>
  <NuxtLayout name="counter">
    <template #actions>
      <UButton
        to="/pos"
        icon="i-lucide-scan-barcode"
        label="Point of sale"
        color="primary"
        class="min-h-10"
        :ui="{ label: 'max-md:sr-only' }"
      />
    </template>

    <div class="grid h-full grid-cols-1 gap-3 p-3 lg:grid-cols-[440px_1fr]">
      <section
        class="flex min-h-0 flex-col gap-3"
        :class="isSaleShown ? 'max-lg:hidden' : ''"
      >
        <div class="flex flex-col gap-1">
          <h1 class="font-display text-2xl font-bold">
            Sales
          </h1>
          <span class="text-sm text-muted">{{ auth.can('view-all-sales') ? 'All cashiers · Main store' : `Your sales only · ${auth.user?.name}` }}</span>
        </div>
        <UiChipGroup
          v-model="day"
          :options="days"
          label="Day"
          class="*:grow *:basis-[calc(50%-0.25rem)] *:justify-center"
        />
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Find by receipt number"
          size="xl"
          aria-label="Find sale by number"
        />
        <div
          ref="listBox"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <UEmpty
            v-if="status !== 'pending' && !list?.data.length"
            icon="i-lucide-receipt"
            title="No sales here"
          />
          <ul class="flex flex-col gap-2">
            <li
              v-for="sale in list?.data ?? []"
              :key="sale.id"
            >
              <button
                type="button"
                class="flex min-h-16 w-full items-center gap-3 rounded-xl border-2 bg-default px-3 py-2 text-left"
                :class="selected?.id === sale.id ? 'border-secondary-500' : 'border-line hover:bg-sand'"
                :aria-pressed="selected?.id === sale.id"
                @click="pick(sale)"
              >
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="font-semibold">{{ sale.number }}</span>
                  <span class="truncate text-sm text-muted">{{ when(sale.created_at) }} · {{ sale.customer?.name }} · {{ sale.payment_method_label }}</span>
                </span>
                <span class="flex flex-col items-end gap-1">
                  <span class="font-bold">{{ peso(sale.total) }}</span>
                  <UBadge
                    :label="STATUS[sale.display_status].label"
                    :color="STATUS[sale.display_status].color"
                    variant="soft"
                  />
                </span>
              </button>
            </li>
          </ul>
        </div>
        <UPagination
          v-if="(list?.meta.last_page ?? 1) > 1"
          v-model:page="page"
          :total="list?.meta.total ?? 0"
          :items-per-page="list?.meta.per_page ?? 50"
          :sibling-count="1"
          class="flex justify-center"
        />
      </section>

      <section
        class="flex min-h-0 flex-col overflow-y-auto rounded-2xl bg-default p-4 ring ring-line sm:p-5"
        :class="isSaleShown ? '' : 'max-lg:hidden'"
      >
        <UButton
          label="All sales"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="outline"
          class="mb-3 min-h-11 shrink-0 self-start lg:hidden"
          @click="isSaleShown = false; view = 'detail'"
        />
        <UEmpty
          v-if="!selected"
          icon="i-lucide-mouse-pointer-click"
          title="Pick a sale"
        />
        <template v-else>
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-display text-2xl font-bold">
                  {{ selected.number }}
                </h2>
                <UBadge
                  :label="STATUS[selected.display_status].label"
                  :color="STATUS[selected.display_status].color"
                  variant="soft"
                  size="lg"
                />
              </div>
              <p class="text-sm text-muted">
                {{ when(selected.created_at) }} · {{ selected.customer?.name }} · Cashier {{ selected.cashier?.name }} · {{ selected.payment_method_label }}{{ selected.payment_reference ? ` · ref ${selected.payment_reference}` : '' }}
              </p>
            </div>
            <div
              v-if="view === 'detail'"
              class="flex flex-wrap gap-2"
            >
              <UButton
                label="Reprint"
                icon="i-lucide-printer"
                color="neutral"
                variant="outline"
                @click="print.receipt(selected.id, { reprint: true })"
              />
              <UButton
                label="Return items"
                icon="i-lucide-undo-2"
                color="secondary"
                :disabled="!selected.can_return"
                @click="view = 'return'"
              />
              <UButton
                label="Void sale"
                icon="i-lucide-ban"
                color="error"
                variant="outline"
                :disabled="!selected.can_void"
                @click="voidOpen = true"
              />
            </div>
          </div>

          <UAlert
            v-if="selected.status === 'voided'"
            class="mt-4"
            color="error"
            variant="soft"
            icon="i-lucide-ban"
            :title="`Voided · ${selected.void_number}`"
            :description="`${selected.void_reason}. Stock was returned and the sale stays on record.`"
          />

          <SalesReturnPanel
            v-if="view === 'return' && selected.lines"
            :key="selected.id"
            class="mt-4"
            :sale="selected"
            @done="onReturned"
            @cancel="view = 'detail'"
          />

          <template v-else>
            <table class="mt-4 w-full text-[15px]">
              <thead>
                <tr class="border-b border-line text-left text-sm text-muted">
                  <th class="py-2 font-semibold">
                    Item
                  </th>
                  <th class="py-2 text-right font-semibold">
                    Qty
                  </th>
                  <th class="py-2 text-right font-semibold max-md:hidden">
                    Returned
                  </th>
                  <th class="py-2 text-right font-semibold max-md:hidden">
                    Price
                  </th>
                  <th class="py-2 text-right font-semibold">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="line in selected.lines"
                  :key="line.id"
                  class="border-b border-muted"
                >
                  <td class="py-2.5">
                    <div class="font-semibold">
                      {{ line.name }}
                    </div>
                    <div class="text-sm text-muted md:hidden">
                      {{ peso(line.unit_price) }} each{{ line.qty_returned ? ` · ${qty(line.qty_returned, line.unit)} returned` : '' }}
                    </div>
                    <div
                      v-if="line.discount_pct || line.is_over_stock"
                      class="text-xs text-warning"
                    >
                      {{ [line.discount_pct ? `${line.discount_pct}% off` : '', line.is_over_stock ? 'Sold over stock' : ''].filter(Boolean).join(' · ') }}
                    </div>
                  </td>
                  <td class="py-2.5 ps-3 text-right whitespace-nowrap">
                    {{ qty(line.qty, line.unit) }}
                  </td>
                  <td class="py-2.5 text-right max-md:hidden">
                    {{ line.qty_returned ? qty(line.qty_returned, line.unit) : '—' }}
                  </td>
                  <td class="py-2.5 text-right max-md:hidden">
                    {{ peso(line.unit_price) }}
                  </td>
                  <td class="py-2.5 ps-3 text-right font-semibold">
                    {{ peso(line.line_total) }}
                  </td>
                </tr>
              </tbody>
            </table>
            <dl class="mt-3 ms-auto flex w-full max-w-xs flex-col gap-1 text-[15px]">
              <div class="flex justify-between">
                <dt class="text-muted">
                  Subtotal
                </dt><dd>{{ peso(selected.subtotal) }}</dd>
              </div>
              <div
                v-if="selected.discount_total"
                class="flex justify-between"
              >
                <dt class="text-muted">
                  Discounts
                </dt><dd>{{ peso(-selected.discount_total) }}</dd>
              </div>
              <div class="flex justify-between">
                <dt class="text-muted">
                  VAT
                </dt><dd>{{ peso(selected.vat_total) }}</dd>
              </div>
              <div class="flex justify-between font-display text-xl font-bold">
                <dt>Total</dt><dd>{{ peso(selected.total) }}</dd>
              </div>
              <div
                v-if="selected.payment_method === 'cash'"
                class="flex justify-between text-sm text-muted"
              >
                <dt>Cash {{ peso(selected.amount_received) }}</dt><dd>Change {{ peso(selected.change_due) }}</dd>
              </div>
              <div
                v-if="selected.balance_due"
                class="flex justify-between text-sm"
              >
                <dt class="text-muted">
                  Still owed · due {{ shortDate(selected.due_date) }}
                </dt><dd class="font-semibold">
                  {{ peso(selected.balance_due) }}
                </dd>
              </div>
            </dl>

            <section
              v-if="selected.returns?.length"
              class="mt-5 flex flex-col gap-2"
            >
              <h3 class="font-display text-lg font-bold">
                Returns
              </h3>
              <div
                v-for="ret in selected.returns"
                :key="ret.id"
                class="rounded-xl bg-sand p-3 text-sm"
              >
                <div class="font-semibold">
                  {{ ret.number }} · {{ peso(ret.refund_total) }} · {{ ret.refund_method_label }}
                </div>
                <div class="text-muted">
                  {{ when(ret.created_at) }} · {{ ret.reason }} · by {{ ret.user?.name }}{{ ret.authorized_by ? ` · authorized by ${ret.authorized_by}` : '' }}
                </div>
                <div>
                  {{ ret.lines?.map(l => `${l.name}: ${l.qty_good ? qty(l.qty_good, l.unit) + ' good' : ''}${l.qty_good && l.qty_damaged ? ', ' : ''}${l.qty_damaged ? qty(l.qty_damaged, l.unit) + ' damaged' : ''}`).join(' · ') }}
                </div>
              </div>
            </section>
          </template>

          <SalesVoidModal
            v-model:open="voidOpen"
            :sale="selected"
            @voided="onVoided"
          />
        </template>
      </section>
    </div>
  </NuxtLayout>
</template>
