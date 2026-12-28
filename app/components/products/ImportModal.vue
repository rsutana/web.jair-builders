<script setup lang="ts">
import type { ImportResult } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ imported: [] }>()

const api = useApi()
const toast = useToast()
const file = ref<File | null>(null)
const result = ref<ImportResult | null>(null)
const { busy: loading, run } = useAction()
const { chosen: storeChosen, mustChoose, isMissing: isStoreMissing, target } = useStoreChoice()

watch(open, (value) => {
  if (value) {
    file.value = null
    result.value = null
  }
})

async function upload() {
  if (!file.value) {
    return
  }
  const body = new FormData()
  body.append('file', file.value)
  if (target.value) {
    body.append('store_id', String(target.value))
  }
  const imported = await run(() => api.post<ImportResult>('/products/import', body))
  if (imported) {
    const { imported: added, skipped, errors } = imported
    toast.add({
      title: `${added} imported`,
      description: `${skipped.length} skipped as duplicates · ${errors.length} with errors`,
      color: errors.length ? 'warning' : 'success',
      icon: errors.length ? 'i-lucide-triangle-alert' : 'i-lucide-check'
    })
    if (added) {
      emit('imported')
    }
    // Skipped and refused rows stay listed until the user is done with them.
    result.value = imported
    open.value = skipped.length > 0 || errors.length > 0
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Import products"
    description="Pick a CSV file, review the row errors, valid rows are imported. Existing SKUs are skipped."
  >
    <template #body>
      <div class="flex flex-col gap-4">
        <UButton
          :href="api.url('/products/import/template')"
          target="_blank"
          icon="i-lucide-download"
          label="Download the template"
          variant="link"
          color="secondary"
          class="self-start px-0"
        />
        <UiStoreField
          v-if="mustChoose"
          v-model="storeChosen"
          info="Opening stock, reorder levels and max stock in the file go to this store. The products and prices are for every store."
        />
        <UFileUpload
          v-model="file"
          accept=".csv,text/csv"
          label="Drop the CSV here"
          description="Columns: sku, name, category, brand, unit, price, cost, min_price, reorder_level, max_stock, barcode, is_decimal_qty, opening_qty"
          class="min-h-40 w-full"
        />
        <div
          v-if="result"
          class="flex flex-col gap-2"
        >
          <p
            v-if="result.skipped.length"
            class="text-sm text-muted"
          >
            Skipped, SKU already exists: {{ result.skipped.join(', ') }}
          </p>
          <ul
            v-if="result.errors.length"
            class="max-h-48 overflow-y-auto rounded-xl bg-sand p-3 text-sm"
          >
            <li
              v-for="row in result.errors"
              :key="row.row"
            >
              <strong>Row {{ row.row }}{{ row.sku ? ` · ${row.sku}` : '' }}:</strong> {{ row.messages.join(' ') }}
            </li>
          </ul>
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          label="Close"
          color="neutral"
          variant="outline"
          @click="open = false"
        />
        <UButton
          label="Import"
          color="primary"
          :loading="loading"
          :disabled="!file || isStoreMissing"
          @click="upload"
        />
      </div>
    </template>
  </UModal>
</template>
