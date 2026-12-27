<script setup lang="ts">
import type { LookupList, LookupName, LookupRow, Tone } from '~/types/api'

/**
 * Generic editor for one lookup list: drag to reorder; add and edit in a slide panel with the list's
 * extra columns (behavior, prefix, flags …); turn off and delete. System rows keep their code and
 * locked fields.
 */
const props = defineProps<{ name: LookupName, title: string, list: LookupList }>()
const emit = defineEmits<{ changed: [] }>()

type FieldType = 'bool' | 'number' | 'behavior' | 'text'
type Form = { name: string, description: string, icon: string, tone: Tone, is_active: boolean, extra: Record<string, unknown> }

const api = useApi()
const toast = useToast()

const LABELS: Record<string, string> = {
  allows_decimal: 'Sold in fractions', behavior: 'Behaves like', min_reference_length: 'Min. reference digits',
  reference_label: 'Reference label', is_pos: 'At the POS', is_account_payment: 'For account payments',
  is_pin_required: 'Needs Owner PIN', prefix: 'Prefix', pad_length: 'Digits'
}
const BEHAVIORS: Record<string, { value: string, label: string }[]> = {
  'payment-methods': [{ value: 'cash', label: 'Cash (change)' }, { value: 'reference', label: 'Reference number' }],
  'refund-methods': [{ value: 'cash', label: 'Cash' }, { value: 'original', label: 'Original method' }]
}
/** Behaviors only system entries have, so they can't be picked. */
const SYSTEM_BEHAVIORS: Record<string, string> = { account: 'Charge to customer', credit: 'Credit to account' }

/** Lists shown as choice tiles: their rows also get an icon, a color and a one-line description. */
const TILE_LISTS: LookupName[] = ['adjustment-reasons', 'override-reasons', 'adjustment-modes', 'customer-types', 'payment-methods', 'refund-methods', 'negative-stock-policies']
const hasLook = computed(() => TILE_LISTS.includes(props.name))
const TONE_ITEMS: { value: Tone, label: string }[] = [
  { value: 'secondary', label: 'Steel' }, { value: 'success', label: 'Green' }, { value: 'warning', label: 'Caution' },
  { value: 'error', label: 'Red' }, { value: 'primary', label: 'Hi-vis' }, { value: 'neutral', label: 'Grey' }
]

function fieldType(field: string): FieldType {
  if (field === 'behavior') return 'behavior'
  if (field.startsWith('is_') || field.startsWith('allows_')) return 'bool'
  if (field.endsWith('_length')) return 'number'

  return 'text'
}

function blank(field: string): unknown {
  return { bool: false, number: 0, behavior: BEHAVIORS[props.name]?.[0]?.value, text: '' }[fieldType(field)]
}

function isLocked(field: string, row: LookupRow | 'new' | null): boolean {
  return row !== null && row !== 'new' && row.is_system && props.list.system_locked_fields.includes(field)
}

const { form, editing, removing, editorOpen, removeOpen, saving, deleting, error, edit, save, remove } = useRecordEditor({
  path: `/lookups/${props.name}`,
  keyOf: (row: LookupRow) => row.code,
  toForm: (row: LookupRow | null): Form => ({
    name: row?.name ?? '',
    description: row?.description ?? '',
    icon: row?.icon ?? 'i-lucide-tag',
    tone: row?.tone ?? 'secondary',
    is_active: row?.is_active ?? true,
    extra: Object.fromEntries(props.list.extra_fields.map(field => [field, row ? row[field] : blank(field)]))
  }),
  // The API refuses locked fields, and `is_active` on lists with fixed entries.
  toBody: ({ name, description, icon, tone, is_active, extra }, row) => ({
    name,
    ...(hasLook.value ? { description, icon, tone } : {}),
    ...(props.list.allows_create ? { is_active } : {}),
    ...Object.fromEntries(Object.entries(extra).filter(([field]) => !isLocked(field, row)))
  }),
  reload: async () => emit('changed')
})

const container = useTemplateRef<HTMLElement>('container')
const { items, onHandleKey } = useReorder<LookupRow>({
  container,
  rows: () => props.list.rows,
  keyOf: row => row.code,
  save: async (codes) => {
    await api.put(`/lookups/${props.name}/order`, { codes })
    toast.add({ id: 'order-saved', title: `${props.title}: order saved`, color: 'success', icon: 'i-lucide-check' })
  },
  reload: () => emit('changed')
})

const preview = computed(() => [{ value: 'preview', label: form.name.trim() || 'Name', sub: form.description || undefined, icon: form.icon, tone: form.tone }])

function behaviorLabel(value: unknown): string {
  return BEHAVIORS[props.name]?.find(item => item.value === value)?.label ?? SYSTEM_BEHAVIORS[String(value)] ?? String(value ?? '')
}

const deleteNote = computed(() => props.name === 'override-reasons'
  ? 'It can’t be picked anymore. Past approvals keep the reason they were logged with.'
  : 'Only entries that were never used can be deleted. Otherwise, edit it and turn it off.')

/** The extra columns worth showing on a row: flags that are on, and values that are set. */
function facts(row: LookupRow): string[] {
  return props.list.extra_fields.filter(field => row[field]).map((field) => {
    const label = LABELS[field] ?? field
    const type = fieldType(field)

    return type === 'bool' ? label : `${label}: ${type === 'behavior' ? behaviorLabel(row[field]) : row[field]}`
  })
}
</script>

<template>
  <section class="flex flex-col gap-3 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
    <div class="flex min-h-9 items-center justify-between gap-3">
      <h2 class="font-display text-lg font-bold">
        {{ title }}
      </h2>
      <UButton
        v-if="list.allows_create"
        label="Add"
        icon="i-lucide-plus"
        color="secondary"
        variant="outline"
        :aria-label="`Add to ${title}`"
        @click="edit(null)"
      />
    </div>

    <ol
      ref="container"
      class="flex flex-col"
    >
      <li
        v-for="(row, index) in items"
        :key="row.code"
        class="flex items-center gap-2 border-b border-muted bg-default py-2 last:border-b-0 sm:gap-3"
      >
        <button
          type="button"
          data-drag-handle
          class="flex h-12 shrink-0 cursor-grab touch-none items-center gap-1.5 rounded-lg px-1 text-muted hover:bg-sand focus-visible:outline-2 focus-visible:outline-secondary-500 active:cursor-grabbing"
          :aria-label="`Move ${row.name}, number ${index + 1} of ${items.length}. Drag, or use the up and down arrow keys.`"
          @keydown="onHandleKey($event, index)"
        >
          <UIcon
            name="i-lucide-grip-vertical"
            class="size-5"
          />
          <span class="flex size-7 items-center justify-center rounded-full bg-secondary-100 text-sm font-bold text-secondary-500">{{ index + 1 }}</span>
        </button>
        <UiStatIcon
          v-if="hasLook"
          :name="row.icon ?? 'i-lucide-tag'"
          :tone="row.tone ?? 'default'"
          class="max-sm:hidden"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-1 xl:flex-row xl:items-center xl:gap-4">
          <div
            class="flex min-w-0 flex-col xl:flex-1"
            :class="row.is_active ? '' : 'opacity-60'"
          >
            <span class="text-[15px] font-semibold wrap-break-word text-highlighted">{{ row.name }}</span>
            <span
              v-if="hasLook && row.description"
              class="text-sm text-muted"
            >{{ row.description }}</span>
            <span class="text-xs text-muted">{{ row.code }}{{ row.is_system ? ' · system' : '' }}</span>
          </div>
          <div
            v-if="!row.is_active || facts(row).length"
            class="flex flex-wrap gap-1 xl:max-w-1/2 xl:justify-end"
          >
            <UBadge
              v-if="!row.is_active"
              label="Off"
              color="warning"
              variant="soft"
            />
            <UBadge
              v-for="fact in facts(row)"
              :key="fact"
              :label="fact"
              color="neutral"
              variant="soft"
            />
          </div>
        </div>
        <div class="flex shrink-0 gap-1 sm:gap-2">
          <UButton
            icon="i-lucide-pencil"
            :aria-label="`Edit ${row.name}`"
            color="neutral"
            variant="outline"
            @click="edit(row)"
          />
          <UButton
            v-if="list.allows_create"
            icon="i-lucide-trash-2"
            :aria-label="`Delete ${row.name}`"
            color="error"
            variant="ghost"
            :class="row.is_system ? 'invisible' : ''"
            @click="removing = row"
          />
        </div>
      </li>
    </ol>
    <p
      v-if="!items.length"
      class="text-muted"
    >
      No entries yet.
    </p>

    <USlideover
      v-model:open="editorOpen"
      :title="editing === 'new' ? `Add to ${title}` : `Edit ${editing?.name ?? ''}`"
      :description="editing && editing !== 'new' ? `${title} · ${editing.code}${editing.is_system ? ' · system' : ''}` : 'New entries go to the end of the list.'"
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
            :error="error?.field('name') ?? error?.field('code')"
          >
            <UInput
              v-model="form.name"
              class="w-full"
              maxlength="120"
              autofocus
            />
          </UFormField>
          <template v-if="hasLook">
            <UFormField
              label="Description"
              hint="optional"
              :error="error?.field('description')"
            >
              <UInput
                v-model="form.description"
                class="w-full"
                maxlength="255"
                placeholder="One line"
              />
            </UFormField>
            <div class="grid grid-cols-2 items-end gap-3">
              <UFormField
                label="Icon"
                :error="error?.field('icon')"
              >
                <USelectMenu
                  v-model="form.icon"
                  :items="ICON_ITEMS"
                  value-key="value"
                  :icon="form.icon"
                  :search-input="{ placeholder: 'Find icon' }"
                  class="w-full"
                />
              </UFormField>
              <UFormField
                label="Color"
                :error="error?.field('tone')"
              >
                <USelect
                  v-model="form.tone"
                  :items="TONE_ITEMS"
                  class="w-full"
                />
              </UFormField>
            </div>
          </template>
          <template
            v-for="field in list.extra_fields"
            :key="field"
          >
            <USwitch
              v-if="fieldType(field) === 'bool'"
              v-model="(form.extra[field] as boolean)"
              :label="LABELS[field] ?? field"
              :disabled="isLocked(field, editing)"
              color="secondary"
            />
            <UiField
              v-else
              :label="LABELS[field] ?? field"
              :info="isLocked(field, editing) ? 'Fixed: the app relies on it for this entry.' : undefined"
              :error="error?.field(field)"
            >
              <UInputNumber
                v-if="fieldType(field) === 'number'"
                v-model="(form.extra[field] as number)"
                :min="0"
                :disabled="isLocked(field, editing)"
                class="w-full"
              />
              <UInput
                v-else-if="fieldType(field) === 'behavior' && isLocked(field, editing)"
                :model-value="behaviorLabel(form.extra[field])"
                disabled
                class="w-full"
              />
              <USelect
                v-else-if="fieldType(field) === 'behavior'"
                v-model="(form.extra[field] as string)"
                :items="BEHAVIORS[name] ?? []"
                class="w-full"
              />
              <UInput
                v-else
                v-model="(form.extra[field] as string)"
                :disabled="isLocked(field, editing)"
                class="w-full"
              />
            </UiField>
          </template>
          <USwitch
            v-if="list.allows_create"
            v-model="form.is_active"
            label="In use"
            description="Off hides it from new entries. Past records keep it."
            color="secondary"
          />
          <div
            v-if="hasLook"
            class="flex flex-col gap-2 rounded-xl bg-sand p-3"
          >
            <span class="text-sm text-muted">Preview</span>
            <UiChipGroup
              :options="preview"
              look="tile"
              :columns="1"
              label="Preview"
              inert
            />
          </div>
          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              @click="editing = null"
            />
            <UButton
              type="submit"
              :label="editing === 'new' ? 'Add entry' : 'Save entry'"
              color="primary"
              :loading="saving"
            />
          </div>
        </form>
      </template>
    </USlideover>

    <UModal
      v-model:open="removeOpen"
      :title="`Delete ${removing?.name}?`"
      :description="deleteNote"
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
            :loading="deleting"
            @click="remove"
          />
        </div>
      </template>
    </UModal>
  </section>
</template>
