<script setup lang="ts">
import type { Sale, SaleReturn } from '~/types/api'

/** One sale in the slide panel: items, totals and returns, with reprint, return and void. `lines` arrive after it opens. */
const props = defineProps<{ sale: Sale }>()
const emit = defineEmits<{ changed: [sale: Sale] }>()
/** The return form is shown instead of the details. */
const returning = defineModel<boolean>('returning', { default: false })

const toast = useToast()
const print = usePrintWindow()
const voidOpen = ref(false)
const { hasBranches } = useStores()
const status = computed(() => SALE_STATUS[props.sale.display_status])

function onVoided(sale: Sale, number: string) {
  toast.add({ title: 'Sale voided', description: `${sale.number} · logged as ${number}. All items are back in stock; reverse the payment with the customer now.`, color: 'success', icon: 'i-lucide-check', duration: 8000 })
  emit('changed', { ...props.sale, ...sale })
}

function onReturned(sale: Sale, saleReturn: SaleReturn, number: string) {
  toast.add({ title: `Refund done · ${number}`, description: `${peso(saleReturn.refund_total)} · ${saleReturn.refund_method_label}. Linked to ${sale.number}.`, color: 'success', icon: 'i-lucide-check', duration: 8000 })
  returning.value = false
  emit('changed', sale)
}

/** "2 pcs good, 1 pc damaged". */
function returnedText(line: NonNullable<SaleReturn['lines']>[number]): string {
  return [
    line.qty_good ? `${qty(line.qty_good, line.unit)} good` : '',
    line.qty_damaged ? `${qty(line.qty_damaged, line.unit)} damaged` : ''
  ].filter(Boolean).join(', ')
}
</script>

<template>
  <SalesReturnPanel
    v-if="returning && sale.lines"
    :key="sale.id"
    :sale="sale"
    @done="onReturned"
    @cancel="returning = false"
  />

  <div
    v-else
    class="flex flex-col gap-5"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <UBadge
        :label="status.label"
        :color="status.color"
        :icon="status.icon"
        variant="soft"
        size="lg"
      />
      <span class="text-sm text-muted"><template v-if="hasBranches">{{ sale.store?.name }} · </template>Cashier {{ sale.cashier?.name }} · {{ sale.payment_method_label }}{{ sale.payment_reference ? ` · ref ${sale.payment_reference}` : '' }}</span>
    </div>

    <UAlert
      v-if="sale.status === 'voided'"
      color="error"
      variant="soft"
      icon="i-lucide-ban"
      :title="`Voided · ${sale.void_number}`"
      :description="`${sale.void_reason}. Stock was returned and the sale stays on record.`"
    />

    <div class="flex flex-wrap gap-2">
      <UButton
        label="Return items"
        icon="i-lucide-undo-2"
        color="secondary"
        :disabled="!sale.can_return || !sale.lines"
        @click="returning = true"
      />
      <UButton
        label="Reprint"
        icon="i-lucide-printer"
        color="neutral"
        variant="outline"
        @click="print.receipt(sale.id, { reprint: true })"
      />
      <UButton
        label="Void sale"
        icon="i-lucide-ban"
        color="error"
        variant="outline"
        :disabled="!sale.can_void"
        @click="voidOpen = true"
      />
    </div>

    <div>
      <table class="w-full text-[15px]">
        <thead>
          <tr class="border-b border-line text-left text-sm text-muted">
            <th class="py-2 font-semibold">
              Item
            </th>
            <th class="py-2 ps-3 text-right font-semibold">
              Qty
            </th>
            <th class="py-2 ps-3 text-right font-semibold max-md:hidden">
              Returned
            </th>
            <th class="py-2 ps-3 text-right font-semibold max-md:hidden">
              Price
            </th>
            <th class="py-2 ps-3 text-right font-semibold">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!sale.lines">
            <td
              colspan="5"
              class="py-2.5"
            >
              <USkeleton class="h-11 w-full" />
            </td>
          </tr>
          <tr
            v-for="line in sale.lines"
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
            <td class="py-2.5 ps-3 text-right whitespace-nowrap max-md:hidden">
              {{ line.qty_returned ? qty(line.qty_returned, line.unit) : '—' }}
            </td>
            <td class="py-2.5 ps-3 text-right max-md:hidden">
              {{ peso(line.unit_price) }}
            </td>
            <td class="py-2.5 ps-3 text-right font-semibold">
              {{ peso(line.line_total) }}
            </td>
          </tr>
        </tbody>
      </table>
      <dl class="ms-auto mt-3 flex w-full max-w-xs flex-col gap-1 text-[15px]">
        <div class="flex justify-between">
          <dt class="text-muted">
            Subtotal
          </dt><dd>{{ peso(sale.subtotal) }}</dd>
        </div>
        <div
          v-if="sale.discount_total"
          class="flex justify-between"
        >
          <dt class="text-muted">
            Discounts
          </dt><dd>{{ peso(-sale.discount_total) }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-muted">
            VAT
          </dt><dd>{{ peso(sale.vat_total) }}</dd>
        </div>
        <div class="flex justify-between font-display text-xl font-bold">
          <dt>Total</dt><dd>{{ peso(sale.total) }}</dd>
        </div>
        <div
          v-if="sale.payment_method === 'cash'"
          class="flex justify-between text-sm text-muted"
        >
          <dt>Cash {{ peso(sale.amount_received) }}</dt><dd>Change {{ peso(sale.change_due) }}</dd>
        </div>
        <div
          v-if="sale.balance_due"
          class="flex justify-between text-sm"
        >
          <dt class="text-muted">
            Still owed · due {{ shortDate(sale.due_date) }}
          </dt><dd class="font-semibold">
            {{ peso(sale.balance_due) }}
          </dd>
        </div>
      </dl>
    </div>

    <section
      v-if="sale.returns?.length"
      class="flex flex-col gap-2"
    >
      <h3 class="font-display text-lg font-bold">
        Returns
      </h3>
      <div
        v-for="ret in sale.returns"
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
          {{ ret.lines?.map(line => `${line.name}: ${returnedText(line)}`).join(' · ') }}
        </div>
      </div>
    </section>

    <SalesVoidModal
      v-model:open="voidOpen"
      :sale="sale"
      @voided="onVoided"
    />
  </div>
</template>
