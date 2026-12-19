<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { Category } from '~/types/api'

/**
 * Product categories: name, icon and display order, as used by the product form, the Products side
 * panel and the POS filter. A category that still has products can't be deleted.
 */
const api = useApi()
const toast = useToast()
const { categories, reloadCategories } = useCatalog()
const editing = ref<Category | 'new' | null>(null)
const removing = ref<Category | null>(null)
const editorOpen = useOpenWhile(editing)
const removeOpen = useOpenWhile(removing)
const form = reactive({ name: '', icon: DEFAULT_CATEGORY_ICON, sort_order: null as number | null })
const { busy: loading, run: runLoad } = useAction({ toastErrors: true })
const { busy: saving, error, run: runSave } = useAction()
const { busy: deleting, run: runRemove } = useAction({ toastErrors: true })

// Always fetched: the product counts change while the app is open.
onMounted(() => runLoad(reloadCategories))

const columns: TableColumn<Category>[] = [
  { accessorKey: 'name', header: 'Category', meta: mainColumn },
  { accessorKey: 'product_count', header: () => h('span', { class: 'block text-right' }, 'Products'), meta: hideBelow.md },
  { accessorKey: 'sort_order', header: () => h('span', { class: 'block text-right' }, 'Order'), meta: hideBelow.md },
  { id: 'actions', header: () => h('span', { class: 'sr-only' }, 'Actions') }
]

/** The category as its POS filter button. */
const preview = computed(() => [{ value: 'preview', label: form.name.trim() || 'Category name', icon: form.icon }])

function productCount(category: Category): string {
  return `${category.product_count ?? 0} ${category.product_count === 1 ? 'product' : 'products'}`
}

function edit(category: Category | null) {
  error.value = null
  Object.assign(form, { name: category?.name ?? '', icon: category?.icon ?? DEFAULT_CATEGORY_ICON, sort_order: category?.sort_order ?? null })
  editing.value = category ?? 'new'
}

async function save() {
  const category = editing.value
  if (!category) return
  const body = { ...form, sort_order: form.sort_order ?? null }
  const saved = await runSave(() => category === 'new' ? api.post<Category>('/categories', body) : api.patch<Category>(`/categories/${category.id}`, body))
  if (saved) {
    toast.add({ title: category === 'new' ? `${saved.name} added` : `${saved.name} saved`, color: 'success', icon: 'i-lucide-check' })
    editing.value = null
    await runLoad(reloadCategories)
  }
}

async function remove() {
  const category = removing.value
  if (!category) return
  await runRemove(async () => {
    await api.del(`/categories/${category.id}`)
    toast.add({ title: `${category.name} deleted`, color: 'neutral' })
    removing.value = null
  })
  await runLoad(reloadCategories)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex justify-end">
      <UButton
        label="Add category"
        icon="i-lucide-plus"
        color="secondary"
        @click="edit(null)"
      />
    </div>

    <div class="overflow-hidden rounded-2xl bg-default ring ring-line">
      <UTable
        :data="categories"
        :columns="columns"
        :loading="loading"
        empty="No categories yet. Products need one, so add the first."
        :ui="{ td: 'py-3 text-[15px] max-sm:px-3', th: 'max-sm:px-3' }"
      >
        <template #name-cell="{ row }">
          <div class="flex items-center gap-3">
            <UiStatIcon :name="row.original.icon ?? DEFAULT_CATEGORY_ICON" />
            <div class="flex flex-col">
              <span class="font-semibold whitespace-normal text-highlighted">{{ row.original.name }}</span>
              <span class="text-sm text-muted md:hidden">{{ productCount(row.original) }}</span>
            </div>
          </div>
        </template>
        <template #product_count-cell="{ row }">
          <span class="block text-right">{{ row.original.product_count ?? 0 }}</span>
        </template>
        <template #sort_order-cell="{ row }">
          <span class="block text-right">{{ row.original.sort_order }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end gap-2">
            <UButton
              icon="i-lucide-pencil"
              :aria-label="`Edit ${row.original.name}`"
              color="neutral"
              variant="outline"
              @click="edit(row.original)"
            />
            <UButton
              icon="i-lucide-trash-2"
              :aria-label="`Delete ${row.original.name}`"
              color="error"
              variant="ghost"
              @click="removing = row.original"
            />
          </div>
        </template>
      </UTable>
    </div>

    <USlideover
      v-model:open="editorOpen"
      :title="editing === 'new' ? 'Add category' : 'Edit category'"
      :ui="{ content: 'max-w-xl', body: 'bg-concrete' }"
    >
      <template #body>
        <form
          class="flex flex-col gap-4"
          novalidate
          @submit.prevent="save"
        >
          <UFormField
            label="Name"
            required
            :error="error?.field('name')"
          >
            <UInput
              v-model="form.name"
              class="w-full"
              maxlength="120"
              autofocus
            />
          </UFormField>
          <div class="grid grid-cols-2 items-end gap-3">
            <UFormField
              label="Icon"
              :error="error?.field('icon')"
            >
              <USelectMenu
                v-model="form.icon"
                :items="CATEGORY_ICON_ITEMS"
                value-key="value"
                :icon="form.icon"
                :search-input="{ placeholder: 'Find icon' }"
                class="w-full"
              />
            </UFormField>
            <UiField
              label="Display order"
              info="Position in the product form and the POS filter, lowest first. Blank puts it last."
              :error="error?.field('sort_order')"
            >
              <UInputNumber
                v-model="form.sort_order"
                :min="0"
                :max="1000"
                placeholder="Last"
                class="w-full"
              />
            </UiField>
          </div>
          <div class="flex flex-col gap-2 rounded-xl bg-sand p-3">
            <span class="text-sm text-muted">On the POS filter</span>
            <UiChipGroup
              :options="preview"
              label="Preview"
              inert
            />
          </div>
          <UAlert
            v-if="error && !Object.keys(error.errors).length"
            color="error"
            variant="soft"
            :title="error.message"
          />
          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              @click="editing = null"
            />
            <UButton
              type="submit"
              :label="editing === 'new' ? 'Add category' : 'Save category'"
              color="primary"
              :loading="saving"
            />
          </div>
        </form>
      </template>
    </USlideover>

    <UModal
      v-model:open="removeOpen"
      :title="removing?.product_count ? `${removing.name} can’t be deleted yet` : `Delete ${removing?.name}?`"
      :description="removing?.product_count ? `It still has ${productCount(removing)} (inactive ones count too), and every product needs a category.` : 'It disappears from the product form and the POS filter.'"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            @click="removing = null"
          />
          <UButton
            label="Delete"
            color="error"
            :disabled="!!removing?.product_count"
            :loading="deleting"
            @click="remove"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
