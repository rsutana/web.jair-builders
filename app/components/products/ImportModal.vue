<script setup lang="ts">
import type { ImportResult } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ imported: [] }>()

const api = useApi()
const file = ref<File | null>(null)
const result = ref<ImportResult | null>(null)
const loading = ref(false)
const error = ref<ApiError | null>(null)

watch(open, (value) => {
  if (value) {
    file.value = null
    result.value = null
    error.value = null
  }
})

async function upload() {
  if (!file.value) {
    return
  }
  loading.value = true
  error.value = null
  try {
    const body = new FormData()
    body.append('file', file.value)
    result.value = await api.post<ImportResult>('/products/import', body)
    if (result.value.imported) {
      emit('imported')
    }
  } catch (caught) {
    error.value = caught as ApiError
  } finally {
    loading.value = false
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
        <UFileUpload
          v-model="file"
          accept=".csv,text/csv"
          label="Drop the CSV here"
          description="Columns: sku, name, category, unit, price, cost, min_price, reorder_level, max_stock, barcode, is_decimal_qty, opening_qty"
          class="min-h-40 w-full"
        />
        <UAlert
          v-if="error"
          color="error"
          variant="soft"
          :title="error.field('file') ?? error.message"
        />
        <div
          v-if="result"
          class="flex flex-col gap-2"
        >
          <UAlert
            :color="result.errors.length ? 'warning' : 'success'"
            variant="soft"
            :title="`${result.imported} imported · ${result.skipped.length} skipped as duplicates · ${result.errors.length} with errors`"
            :description="result.skipped.length ? `Skipped: ${result.skipped.join(', ')}` : undefined"
          />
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
          :disabled="!file"
          @click="upload"
        />
      </div>
    </template>
  </UModal>
</template>
