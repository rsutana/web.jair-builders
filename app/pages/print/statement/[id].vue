<script setup lang="ts">
import type { CustomerDetail, StoreSettings } from '~/types/api'

definePageMeta({ layout: false, permission: 'manage-customers' })
useHead({ style: [{ innerHTML: '@page { size: A4; margin: 16mm; } body { background: #fff; }' }] })

const route = useRoute()
const customer = ref<CustomerDetail | null>(null)
const store = ref<StoreSettings | null>(null)

onMounted(async () => {
  const [loaded, settings] = await Promise.all([useApi().get<CustomerDetail>(`/customers/${route.params.id}`), useStoreSettings().load()])
  customer.value = loaded
  store.value = settings
  await nextTick()
  setTimeout(() => window.print(), 300)
})

const open = computed(() => customer.value?.invoices.filter(i => i.balance_due > 0) ?? [])
</script>

<template>
  <div class="mx-auto max-w-[180mm] bg-white p-6 text-[13px] text-ink">
    <template v-if="customer && store">
      <header class="flex items-start justify-between">
        <div class="flex items-center gap-3">
          <AppLogo class="size-14" />
          <div>
            <div class="font-display text-xl font-bold">
              {{ store.business_name }}
            </div>
            <div>{{ store.address }}</div>
          </div>
        </div>
        <div class="text-right">
          <div class="font-display text-2xl font-bold">
            Statement of account
          </div>
          <div>As of {{ shortDate(new Date().toISOString()) }}</div>
        </div>
      </header>
      <section class="mt-6">
        <div class="font-semibold">
          {{ customer.name }}
        </div>
        <div>{{ [customer.contact_person, customer.address, customer.phone].filter(Boolean).join(' · ') }}</div>
        <div>Terms: {{ customer.terms_label }} · Credit limit {{ peso(customer.credit_limit) }}</div>
      </section>
      <table class="mt-6 w-full border-collapse">
        <thead>
          <tr class="border-b-2 border-ink text-left">
            <th class="py-2">
              Invoice
            </th><th class="py-2">
              Date
            </th><th class="py-2">
              Due
            </th><th class="py-2 text-right">
              Amount
            </th><th class="py-2 text-right">
              Open
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="invoice in open"
            :key="invoice.id"
            class="border-b border-line"
          >
            <td class="py-2">
              {{ invoice.number }}
            </td>
            <td class="py-2">
              {{ shortDate(invoice.date) }}
            </td>
            <td class="py-2">
              {{ shortDate(invoice.due_date) }}{{ invoice.days_late ? ` · ${invoice.days_late} days late` : '' }}
            </td>
            <td class="py-2 text-right">
              {{ peso(invoice.total) }}
            </td>
            <td class="py-2 text-right">
              {{ peso(invoice.balance_due) }}
            </td>
          </tr>
        </tbody>
      </table>
      <dl class="mt-4 ms-auto w-64">
        <div class="flex justify-between">
          <dt>Overdue</dt><dd>{{ peso(customer.overdue) }}</dd>
        </div>
        <div class="flex justify-between border-t-2 border-ink pt-1 text-base font-bold">
          <dt>Total due</dt><dd>{{ peso(customer.balance) }}</dd>
        </div>
      </dl>
      <p class="mt-8 text-xs text-muted">
        Please settle overdue invoices. Payments are applied to the oldest invoice first.
      </p>
    </template>
  </div>
</template>
