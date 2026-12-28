<script setup lang="ts">
import type { ActionResult, Product, StockTransfer, Store } from '~/types/api'

/** Sends goods from one of the user's stores to any other. They leave its stock right away and wait to be counted there. */
const emit = defineEmits<{ sent: [], cancel: [] }>()

const api = useApi()
const toast = useToast()
const { nameOf } = useStores()
const { chosen: fromChosen, mustChoose, target: from, payload: inStore } = useStoreChoice()
const { term, results, clear } = useProductSearch(8, from)
const { busy, error, run } = useAction()
const { run: runLoad } = useAction()

const stores = ref<Store[]>([])
const to = ref<number>()
const note = ref('')
const lines = ref<{ product: Product, qty?: number }[]>([])

const destinations = computed(() => stores.value.filter(({ id, is_active }) => is_active && id !== from.value))
const isReady = computed(() => !!from.value && !!to.value && lines.value.length > 0 && lines.value.every(({ qty: amount }) => !!amount))

onMounted(async () => {
  stores.value = await runLoad(() => api.get<Store[]>('/stores')) ?? []
  if (destinations.value.length === 1) to.value = destinations.value[0]!.id
})

// The quantities are what the sending store has.
watch(from, () => {
  lines.value = []
  clear()
  if (to.value === from.value) to.value = undefined
})

function add(product: Product) {
  if (!lines.value.some(line => line.product.id === product.id)) {
    lines.value.push({ product })
  }
  clear()
}

async function send() {
  const result = await run(() => api.post<ActionResult<StockTransfer>>('/transfers', {
    ...inStore.value,
    to_store_id: to.value,
    note: note.value || null,
    lines: lines.value.map(line => ({ product_id: line.product.id, qty: line.qty }))
  }))
  if (result) {
    toast.add({ title: `${result.number} sent`, description: `${result.data.to_store.name} counts it on arrival.`, color: 'success', icon: 'i-lucide-check' })
    emit('sent')
  }
}
</script>

<template>
  <form
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent="send"
  >
    <div class="grid items-end gap-3 sm:grid-cols-2">
      <UiStoreField
        v-if="mustChoose"
        v-model="fromChosen"
        label="From"
        :exclude="to"
        :error="error?.field('store_id')"
      />
      <UFormField
        v-else
        label="From"
      >
        <UInput
          :model-value="nameOf(from)"
          icon="i-lucide-store"
          disabled
          class="w-full"
        />
      </UFormField>
      <UiStoreField
        v-model="to"
        label="To"
        :stores="destinations"
        :error="error?.field('to_store_id')"
      />
    </div>

    <div class="relative">
      <UInput
        v-model="term"
        icon="i-lucide-search"
        :placeholder="from ? 'Add a product by name, SKU or barcode' : 'Pick the sending store first'"
        :disabled="!from"
        class="w-full"
        aria-label="Add product"
        @keydown.enter.prevent
      />
      <ul
        v-if="results.length"
        class="absolute inset-x-0 z-10 mt-1 max-h-64 overflow-y-auto rounded-xl bg-default shadow-lg ring ring-line"
      >
        <li
          v-for="product in results"
          :key="product.id"
        >
          <button
            type="button"
            class="flex min-h-12 w-full items-center justify-between gap-3 px-3 text-left hover:bg-sand disabled:opacity-60"
            :disabled="product.qty_available <= 0"
            @click="add(product)"
          >
            <span>{{ product.name }} <span class="text-sm text-muted">· {{ product.sku }}</span></span>
            <span class="shrink-0 text-sm text-muted">{{ product.qty_available > 0 ? `${qty(product.qty_available, product.unit)} available` : 'None here' }}</span>
          </button>
        </li>
      </ul>
    </div>

    <ul
      v-if="lines.length"
      class="flex flex-col gap-2"
    >
      <li
        v-for="(line, index) in lines"
        :key="line.product.id"
        class="grid grid-cols-[1fr_auto] items-end gap-2 rounded-xl bg-default p-3 ring ring-line sm:grid-cols-[1fr_170px_auto]"
      >
        <div class="flex flex-col max-sm:col-span-2">
          <span class="font-semibold">{{ line.product.name }}</span>
          <span class="text-sm text-muted">{{ qty(line.product.qty_available, line.product.unit) }} available</span>
        </div>
        <UFormField
          :label="`Send (${line.product.unit})`"
          :error="error?.field(`lines.${index}.qty`)"
        >
          <UInputNumber
            v-model="line.qty"
            :min="0"
            :max="line.product.qty_available"
            :step="line.product.is_decimal_qty ? 0.5 : 1"
            :step-snapping="!line.product.is_decimal_qty"
            placeholder="0"
            class="w-full"
          />
        </UFormField>
        <UButton
          icon="i-lucide-x"
          :aria-label="`Remove ${line.product.name}`"
          color="error"
          variant="ghost"
          square
          @click="lines.splice(index, 1)"
        />
      </li>
    </ul>
    <UEmpty
      v-else
      icon="i-lucide-package-plus"
      title="Nothing to send yet"
      description="Search for a product to add it."
    />

    <UFormField
      label="Note"
      hint="optional"
      :error="error?.field('note')"
    >
      <UInput
        v-model="note"
        class="w-full"
        maxlength="255"
        placeholder="Driver, plate no., who asked for it"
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
        label="Send"
        icon="i-lucide-truck"
        color="primary"
        :loading="busy"
        :disabled="!isReady"
      />
    </div>
  </form>
</template>
