<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { Brand } from '~/types/api'

/**
 * Product brands under the categories they sell in, as picked in the product form and the Products
 * filter. A brand that still has products can't be deleted.
 */
type Row = { key: string, group: BrandGroup, brand?: Brand }

const { categories, categoryItems, brands, reloadCategories, reloadBrands } = useCatalog()
const search = ref('')
const filter = ref<BrandCategoryFilter>('all')
const descending = ref(false)
const { form, editing, removing, editorOpen, removeOpen, loading, saving, deleting, error, loadError, refresh, edit, save, remove } = useRecordEditor({
  path: '/brands',
  // A new brand starts in the category being looked at.
  toForm: (brand: Brand | null) => ({
    name: brand?.name ?? '',
    category_ids: brand ? [...brand.category_ids] : typeof filter.value === 'number' ? [filter.value] : []
  }),
  reload: () => Promise.all([reloadCategories(), reloadBrands()])
})

// Always fetched: the product counts change while the app is open.
onMounted(refresh)

const filterItems = computed(() => [
  { value: 'all' as BrandCategoryFilter, label: 'All categories', icon: 'i-lucide-tags' },
  ...categoryItems.value.map(item => ({ ...item, value: item.value as BrandCategoryFilter })),
  { value: 'none' as BrandCategoryFilter, label: 'No category', icon: NO_CATEGORY_ICON }
])
const filterIcon = computed(() => filterItems.value.find(item => item.value === filter.value)?.icon)

/** One table: a heading row per category, then its brands. */
const rows = computed<Row[]>(() => groupBrands(brands.value, categories.value, { search: search.value, filter: filter.value, descending: descending.value })
  .flatMap((group) => {
    const key = String(group.category?.id ?? 'none')

    return [{ key, group }, ...group.brands.map(brand => ({ key: `${key}-${brand.id}`, group, brand }))]
  }))

const columns: TableColumn<Row>[] = [
  { id: 'name', header: 'Brand', meta: mainColumn },
  { id: 'product_count', header: () => h('span', { class: 'block text-right' }, 'Products'), meta: hideBelow.md },
  { id: 'actions', header: () => h('span', { class: 'sr-only' }, 'Actions') }
]

function toggleCategory(id: number, isOn: boolean) {
  form.category_ids = isOn ? [...form.category_ids, id] : form.category_ids.filter(current => current !== id)
}

/** The API names the position too (`category_ids.0`). */
const categoryError = computed(() => Object.entries(error.value?.errors ?? {}).find(([field]) => field.startsWith('category_ids'))?.[1][0])

/** "Also in Tools, Paint" for a brand listed under several categories. */
function alsoIn({ brand, group }: Row): string {
  const names = categories.value.filter(({ id }) => id !== group.category?.id && brand?.category_ids.includes(id)).map(({ name }) => name)

  return names.length ? `Also in ${names.join(', ')}` : ''
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="Search brands"
        class="w-full sm:max-w-xs sm:flex-1"
        aria-label="Search brands"
      />
      <UiSearchSelect
        v-model="filter"
        :items="filterItems"
        :icon="filterIcon"
        :search-input="{ placeholder: 'Find category' }"
        class="w-full sm:w-56"
        aria-label="Filter by category"
      />
      <UButton
        label="Add brand"
        icon="i-lucide-plus"
        color="secondary"
        class="self-end sm:ms-auto sm:self-auto"
        @click="edit(null)"
      />
    </div>

    <UiLoadError
      v-if="loadError && !brands.length"
      title="Brands could not be loaded"
      @retry="refresh"
    />
    <UEmpty
      v-else-if="brands.length && !rows.length"
      icon="i-lucide-badge-check"
      title="No brands match"
      description="Try another search or category."
    />
    <div
      v-else
      class="overflow-hidden rounded-2xl bg-default ring ring-line"
    >
      <UTable
        :data="rows"
        :columns="columns"
        :loading="loading"
        :get-row-id="(row: Row) => row.key"
        :meta="{ class: { tr: (row: { original: Row }) => row.original.brand ? '' : 'bg-sand' } }"
        empty="No brands yet. Add one here or from the product form."
        :ui="{ td: 'py-3 text-[15px] max-sm:px-3', th: 'max-sm:px-3' }"
      >
        <template #body-top>
          <UiTableSkeleton
            v-if="loading && !rows.length"
            :columns="columns"
            cell="px-4 max-sm:px-3"
          />
        </template>
        <template #name-header>
          <UButton
            label="Brand"
            :trailing-icon="descending ? 'i-lucide-arrow-down-z-a' : 'i-lucide-arrow-down-a-z'"
            color="neutral"
            variant="ghost"
            class="-mx-2 min-h-10 px-2 font-semibold"
            :aria-label="descending ? 'Brand, sorted Z to A. Sort A to Z' : 'Brand, sorted A to Z. Sort Z to A'"
            @click="descending = !descending"
          />
        </template>
        <template #name-cell="{ row }">
          <div
            v-if="row.original.brand"
            class="flex flex-col sm:ps-13"
          >
            <span class="font-semibold whitespace-normal text-highlighted"><UiMatchText
              :text="row.original.brand.name"
              :term="search"
              is-close
            /></span>
            <span
              v-if="alsoIn(row.original)"
              class="text-sm whitespace-normal text-muted"
            >{{ alsoIn(row.original) }}</span>
            <span class="text-sm text-muted md:hidden">{{ productCount(row.original.brand.product_count) }}</span>
          </div>
          <div
            v-else
            class="flex items-center gap-3"
          >
            <UiStatIcon :name="row.original.group.category ? row.original.group.category.icon ?? DEFAULT_CATEGORY_ICON : NO_CATEGORY_ICON" />
            <div class="flex flex-col">
              <span class="font-bold whitespace-normal text-highlighted">{{ row.original.group.category?.name ?? 'No category' }}</span>
              <span class="text-sm text-muted">{{ row.original.group.brands.length }} {{ row.original.group.brands.length === 1 ? 'brand' : 'brands' }}</span>
            </div>
          </div>
        </template>
        <template #product_count-cell="{ row }">
          <span
            v-if="row.original.brand"
            class="block text-right"
          >{{ row.original.brand.product_count ?? 0 }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div
            v-if="row.original.brand"
            class="flex justify-end gap-2"
          >
            <UButton
              icon="i-lucide-pencil"
              :aria-label="`Edit ${row.original.brand.name}`"
              color="neutral"
              variant="outline"
              @click="edit(row.original.brand)"
            />
            <UButton
              icon="i-lucide-trash-2"
              :aria-label="`Delete ${row.original.brand.name}`"
              color="error"
              variant="ghost"
              @click="removing = row.original.brand"
            />
          </div>
        </template>
      </UTable>
    </div>

    <USlideover
      v-model:open="editorOpen"
      :title="editing === 'new' ? 'Add brand' : 'Edit brand'"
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
          <UiField
            label="Categories"
            hint="optional"
            info="Where this brand is listed. Pick every category it sells in. The product form shows these brands first."
            :error="categoryError"
          >
            <div
              role="group"
              aria-label="Categories"
              class="grid gap-2 sm:grid-cols-2"
            >
              <UCheckbox
                v-for="category in categoryItems"
                :id="`brand-category-${category.value}`"
                :key="category.value"
                :aria-label="category.label"
                :model-value="form.category_ids.includes(category.value)"
                variant="card"
                indicator="end"
                color="secondary"
                :ui="{ root: 'items-center bg-default p-2.5' }"
                @update:model-value="value => toggleCategory(category.value, value === true)"
              >
                <template #label>
                  <span class="flex items-center gap-3">
                    <UiStatIcon :name="category.icon" />
                    <span class="text-[15px] font-semibold">{{ category.label }}</span>
                  </span>
                </template>
              </UCheckbox>
            </div>
          </UiField>
          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              @click="editing = null"
            />
            <UButton
              type="submit"
              :label="editing === 'new' ? 'Add brand' : 'Save brand'"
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
      :description="removing?.product_count ? `It still has ${productCount(removing.product_count)} (inactive ones count too). Change their brand first.` : 'It disappears from the product form and the Products filter.'"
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
