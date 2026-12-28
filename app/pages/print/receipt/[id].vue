<script setup lang="ts">
definePageMeta({ layout: false, permission: 'view-own-sales' })
useHead({ style: [{ innerHTML: '@page { size: 80mm auto; margin: 4mm; } body { background: #fff; }' }] })

const { sale, store, error, isReprint } = usePrintableSale()
</script>

<template>
  <div class="mx-auto w-[72mm] bg-white py-2 font-mono text-[12px] leading-snug text-ink">
    <p v-if="error">
      {{ error }}
    </p>
    <template v-if="sale && store">
      <div class="text-center">
        <div class="text-[14px] font-bold">
          {{ store.business_name }}
        </div>
        <div v-if="store.business_tagline">
          {{ store.business_tagline }}
        </div>
        <div v-if="store.branch">
          {{ store.branch }}
        </div>
        <div v-if="store.address">
          {{ store.address }}
        </div>
        <div v-if="store.phone">
          Tel. {{ store.phone }}
        </div>
        <div v-if="store.tin">
          {{ store.is_vat_registered ? 'VAT Reg' : 'Non-VAT Reg' }} TIN {{ store.tin }}
        </div>
        <div
          v-if="isReprint"
          class="mt-1 font-bold"
        >
          *** REPRINT ***
        </div>
      </div>
      <div class="my-2 border-t border-dashed border-ink" />
      <div>{{ store.is_vat_registered ? 'SALES INVOICE' : 'RECEIPT' }} {{ sale.number }}</div>
      <div>{{ when(sale.created_at) }} · {{ sale.cashier?.name }}</div>
      <div>Customer: {{ sale.customer?.name }}</div>
      <div class="my-2 border-t border-dashed border-ink" />
      <div
        v-for="line in sale.lines"
        :key="line.id"
        class="mb-1"
      >
        <div>{{ line.name }}</div>
        <div class="flex justify-between">
          <span>{{ qty(line.qty, line.unit) }} × {{ peso(line.unit_price) }}{{ line.discount_pct ? ` −${line.discount_pct}%` : '' }}</span>
          <span>{{ peso(line.line_total) }}</span>
        </div>
      </div>
      <div class="my-2 border-t border-dashed border-ink" />
      <div class="flex justify-between">
        <span>Subtotal</span><span>{{ peso(sale.subtotal) }}</span>
      </div>
      <div
        v-if="sale.discount_total"
        class="flex justify-between"
      >
        <span>Discount</span><span>{{ peso(-sale.discount_total) }}</span>
      </div>
      <div
        v-if="store.is_vat_registered"
        class="flex justify-between"
      >
        <span>VAT {{ store.vat_rate }}%{{ store.is_vat_inclusive ? ' incl.' : '' }}</span><span>{{ peso(sale.vat_total) }}</span>
      </div>
      <div class="flex justify-between text-[14px] font-bold">
        <span>TOTAL</span><span>{{ peso(sale.total) }}</span>
      </div>
      <div class="flex justify-between">
        <span>{{ sale.payment_method_label }}{{ sale.payment_reference ? ` ${sale.payment_reference}` : '' }}</span>
        <span>{{ sale.payment_method === 'cash' ? peso(sale.amount_received) : '' }}</span>
      </div>
      <div
        v-if="sale.payment_method === 'cash'"
        class="flex justify-between"
      >
        <span>Change</span><span>{{ peso(sale.change_due) }}</span>
      </div>
      <div
        v-if="sale.payment_method === 'account'"
        class="flex justify-between"
      >
        <span>Due {{ shortDate(sale.due_date) }}</span><span>{{ peso(sale.balance_due) }}</span>
      </div>
      <div
        v-if="sale.status === 'voided'"
        class="mt-1 text-center font-bold"
      >
        VOIDED {{ sale.void_number }}
      </div>
      <div class="my-2 border-t border-dashed border-ink" />
      <div class="text-center">
        {{ store.receipt_footer }}
      </div>
    </template>
  </div>
</template>
