<script setup lang="ts">
definePageMeta({ layout: false, permission: 'view-own-sales' })
useHead({ style: [{ innerHTML: '@page { size: A4; margin: 16mm; } body { background: #fff; }' }] })

const { sale, store, error } = usePrintableSale()
</script>

<template>
  <div class="mx-auto max-w-[180mm] bg-white p-6 text-[13px] text-ink">
    <p v-if="error">
      {{ error }}
    </p>
    <template v-if="sale && store">
      <header class="flex items-start justify-between gap-6">
        <div class="flex items-center gap-3">
          <AppLogo class="size-14" />
          <div>
            <div class="font-display text-xl font-bold">
              {{ store.business_name }}
            </div>
            <div>{{ store.business_tagline }}</div>
            <div v-if="store.branch">
              {{ store.branch }}
            </div>
            <div>{{ store.address }}</div>
            <div v-if="store.phone">
              Tel. {{ store.phone }}
            </div>
            <div v-if="store.tin">
              TIN {{ store.tin }}
            </div>
          </div>
        </div>
        <div class="text-right">
          <div class="font-display text-2xl font-bold">
            {{ store.is_vat_registered ? 'Sales Invoice' : 'Invoice' }}
          </div>
          <div class="font-semibold">
            {{ sale.number }}
          </div>
          <div>{{ shortDate(sale.created_at) }}</div>
          <div
            v-if="sale.status === 'voided'"
            class="font-bold text-error"
          >
            VOIDED · {{ sale.void_number }}
          </div>
        </div>
      </header>
      <section class="mt-6 grid grid-cols-2 gap-6">
        <div>
          <div class="text-xs font-semibold text-muted uppercase">
            Sold to
          </div>
          <div class="font-semibold">
            {{ sale.customer?.name }}
          </div>
        </div>
        <div>
          <div class="text-xs font-semibold text-muted uppercase">
            Payment
          </div>
          <div>{{ sale.payment_method_label }}{{ sale.payment_reference ? ` · ${sale.payment_reference}` : '' }}</div>
          <div v-if="sale.due_date">
            Due {{ shortDate(sale.due_date) }}
          </div>
        </div>
      </section>
      <table class="mt-6 w-full border-collapse">
        <thead>
          <tr class="border-b-2 border-ink text-left">
            <th class="py-2">
              Item
            </th>
            <th class="py-2 text-right">
              Qty
            </th>
            <th class="py-2 text-right">
              Unit price
            </th>
            <th class="py-2 text-right">
              Discount
            </th>
            <th class="py-2 text-right">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="line in sale.lines"
            :key="line.id"
            class="border-b border-line"
          >
            <td class="py-2">
              {{ line.name }} <span class="text-muted">· {{ line.sku }}</span>
            </td>
            <td class="py-2 text-right">
              {{ qty(line.qty, line.unit) }}
            </td>
            <td class="py-2 text-right">
              {{ peso(line.unit_price) }}
            </td>
            <td class="py-2 text-right">
              {{ line.discount_amount ? peso(line.discount_amount) : '—' }}
            </td>
            <td class="py-2 text-right">
              {{ peso(line.line_total) }}
            </td>
          </tr>
        </tbody>
      </table>
      <dl class="mt-4 ms-auto w-64">
        <div class="flex justify-between">
          <dt>Subtotal</dt><dd>{{ peso(sale.subtotal) }}</dd>
        </div>
        <div class="flex justify-between">
          <dt>Discounts</dt><dd>{{ peso(-sale.discount_total) }}</dd>
        </div>
        <div
          v-if="store.is_vat_registered"
          class="flex justify-between"
        >
          <dt>VAT {{ store.vat_rate }}%</dt><dd>{{ peso(sale.vat_total) }}</dd>
        </div>
        <div class="mt-1 flex justify-between border-t-2 border-ink pt-1 text-base font-bold">
          <dt>Total</dt><dd>{{ peso(sale.total) }}</dd>
        </div>
      </dl>
      <footer class="mt-10 text-center text-xs text-muted">
        {{ store.receipt_footer }}
      </footer>
    </template>
  </div>
</template>
