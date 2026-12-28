<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { Store } from '~/types/api'

/** The company's stores. One can be closed but never deleted: its sales and stock history stay. */
const props = defineProps<{ stores: Store[], loading?: boolean, reload: () => Promise<unknown> }>()

const auth = useAuthStore()
const { form, editing, editorOpen, saving, error, edit, save } = useRecordEditor({
  path: '/stores',
  toForm: (store: Store | null) => ({
    name: store?.name ?? '',
    code: store?.code ?? '',
    address: store?.address ?? '',
    phone: store?.phone ?? '',
    tin: store?.tin ?? '',
    receipt_footer: store?.receipt_footer ?? '',
    is_active: store?.is_active ?? true
  }),
  // The sidebar's store picker reads the stores of the signed-in user.
  reload: () => Promise.all([props.reload(), auth.fetchMe()]),
  // A new store is open; a code already printed on documents stays.
  toBody: ({ is_active, code, ...rest }, store) => ({ ...rest, ...(store?.is_code_locked ? {} : { code }), ...(store ? { is_active } : {}) })
})
const isLocked = computed(() => editing.value !== 'new' && !!editing.value?.is_code_locked)

const columns: TableColumn<Store>[] = [
  { accessorKey: 'name', header: 'Store', meta: mainColumn },
  { accessorKey: 'address', header: 'Address', meta: hideBelow.xl },
  { accessorKey: 'user_count', header: () => h('span', { class: 'block text-right' }, 'Staff'), meta: hideBelow.md },
  { accessorKey: 'is_active', header: 'Status' },
  { id: 'actions', header: () => h('span', { class: 'sr-only' }, 'Actions') }
]
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="basis-80 grow text-muted">
        Products, normal prices and customers are shared. Each store has its own stock, sales, staff and document numbers.
      </p>
      <UButton
        label="Add store"
        icon="i-lucide-plus"
        color="secondary"
        class="max-sm:ms-auto"
        @click="edit(null)"
      />
    </div>
    <div class="overflow-hidden rounded-2xl bg-default ring ring-line">
      <UTable
        :data="stores"
        :columns="columns"
        :loading="loading"
        :ui="{ td: 'py-3 text-[15px] max-sm:px-3', th: 'max-sm:px-3' }"
      >
        <template #body-top>
          <UiTableSkeleton
            v-if="loading && !stores.length"
            :columns="columns"
            cell="px-4 max-sm:px-3"
            :rows="3"
          />
        </template>
        <template #name-cell="{ row }">
          <span class="flex flex-col">
            <span class="font-semibold whitespace-normal text-highlighted">{{ row.original.name }}</span>
            <span class="text-sm text-muted">{{ row.original.code }}</span>
          </span>
        </template>
        <template #address-cell="{ row }">
          <span class="whitespace-normal">{{ row.original.address || 'Same as the business' }}</span>
        </template>
        <template #user_count-cell="{ row }">
          <span class="block text-right">{{ row.original.user_count ?? 0 }}</span>
        </template>
        <template #is_active-cell="{ row }">
          <UBadge
            :label="row.original.is_active ? 'Open' : 'Closed'"
            :color="row.original.is_active ? 'success' : 'neutral'"
            variant="soft"
          />
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end">
            <UButton
              icon="i-lucide-pencil"
              :aria-label="`Edit ${row.original.name}`"
              color="neutral"
              variant="outline"
              @click="edit(row.original)"
            />
          </div>
        </template>
      </UTable>
    </div>

    <USlideover
      v-model:open="editorOpen"
      :title="editing === 'new' ? 'Add store' : `Edit ${editing?.name ?? ''}`"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-default' }"
    >
      <template #body>
        <form
          class="flex flex-col gap-7"
          novalidate
          @submit.prevent="save"
        >
          <UiFormSection title="Store">
            <div class="grid grid-cols-1 items-start gap-x-3 gap-y-5 sm:grid-cols-[2fr_1fr]">
              <UFormField
                label="Name"
                required
                :error="error?.field('name')"
              >
                <UInput
                  v-model="form.name"
                  class="w-full"
                  maxlength="80"
                  placeholder="Antipolo"
                  autofocus
                />
              </UFormField>
              <UiField
                label="Code"
                required
                :info="isLocked ? 'Documents already have this code, so it can’t change.' : 'Goes into document numbers, like INV-ANT-2026-00001. It can’t change after the first document.'"
                :error="error?.field('code')"
              >
                <UInput
                  v-model="form.code"
                  class="w-full uppercase"
                  maxlength="6"
                  placeholder="ANT"
                  :disabled="isLocked"
                />
              </UiField>
            </div>
            <USwitch
              v-if="editing !== 'new'"
              v-model="form.is_active"
              label="Open"
              description="A closed store can’t sell or receive. Its history stays in the reports."
              color="secondary"
              :ui="{ root: 'flex-row-reverse justify-between gap-4', wrapper: 'ms-0' }"
            />
            <p
              v-if="error?.field('is_active')"
              class="text-sm text-error"
            >
              {{ error.field('is_active') }}
            </p>
          </UiFormSection>
          <UiFormSection title="On its receipts">
            <p class="text-sm text-muted">
              Leave a field blank to print the one in Business and tax.
            </p>
            <UFormField
              label="Address"
              :error="error?.field('address')"
            >
              <UInput
                v-model="form.address"
                class="w-full"
              />
            </UFormField>
            <div class="grid grid-cols-1 items-start gap-x-3 gap-y-5 sm:grid-cols-2">
              <UFormField
                label="Phone"
                :error="error?.field('phone')"
              >
                <UInput
                  v-model="form.phone"
                  class="w-full"
                />
              </UFormField>
              <UiField
                label="TIN"
                info="With the branch code of this store."
                :error="error?.field('tin')"
              >
                <UInput
                  v-model="form.tin"
                  class="w-full"
                />
              </UiField>
            </div>
            <UFormField
              label="Receipt footer"
              :error="error?.field('receipt_footer')"
            >
              <UInput
                v-model="form.receipt_footer"
                class="w-full"
              />
            </UFormField>
          </UiFormSection>
          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              @click="editing = null"
            />
            <UButton
              type="submit"
              :label="editing === 'new' ? 'Add store' : 'Save store'"
              color="primary"
              :loading="saving"
            />
          </div>
        </form>
      </template>
    </USlideover>
  </div>
</template>
