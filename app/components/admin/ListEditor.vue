<script setup lang="ts">
import type { LookupList, LookupName, LookupRow } from '~/types/api'

/**
 * Generic editor for one lookup list: rename, reorder, turn off, add and delete entries,
 * plus the list's extra columns (behavior, prefix, flags …). System rows keep their code and
 * locked fields.
 */
const props = defineProps<{ name: LookupName, title: string, list: LookupList }>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const toast = useToast()
const drafts = reactive(new Map<string, Record<string, unknown>>())
const adding = ref(false)
const fresh = ref<Record<string, unknown>>({})
const { run: runRow } = useAction({ toastErrors: true })
const { error, run } = useAction()

const LABELS: Record<string, string> = {
  allows_decimal: 'Sold in fractions', behavior: 'Behaves like', min_reference_length: 'Min. reference digits',
  reference_label: 'Reference label', is_pos: 'At the POS', is_account_payment: 'For account payments',
  is_pin_required: 'Needs Owner PIN', prefix: 'Prefix', pad_length: 'Digits'
}
const BEHAVIORS: Record<string, { value: string, label: string }[]> = {
  'payment-methods': [{ value: 'cash', label: 'Cash (change)' }, { value: 'reference', label: 'Reference number' }],
  'refund-methods': [{ value: 'cash', label: 'Cash' }, { value: 'original', label: 'Original method' }]
}

/** Lists shown as choice tiles: their rows also get an icon, a color and a one-line description. */
const TILE_LISTS: LookupName[] = ['adjustment-reasons', 'adjustment-modes', 'customer-types', 'payment-methods', 'refund-methods', 'negative-stock-policies']
const hasLook = computed(() => TILE_LISTS.includes(props.name))
const LOOK_FIELDS = ['description', 'icon', 'tone'] as const
const TONE_ITEMS = [
  { value: 'secondary', label: 'Steel' }, { value: 'success', label: 'Green' }, { value: 'warning', label: 'Caution' },
  { value: 'error', label: 'Red' }, { value: 'primary', label: 'Hi-vis' }, { value: 'neutral', label: 'Grey' }
]
const ICON_ITEMS = [
  'tag', 'package', 'package-x', 'package-plus', 'package-search', 'package-check', 'calendar-x', 'shield-alert', 'shield-check',
  'clipboard-check', 'clipboard-list', 'flag', 'wrench', 'hammer', 'truck', 'recycle', 'gift', 'ban', 'banknote', 'credit-card',
  'smartphone', 'landmark', 'wallet', 'notebook-pen', 'building-2', 'user', 'users', 'hard-hat', 'circle-help'
].map(name => ({ value: `i-lucide-${name}`, label: name.replaceAll('-', ' '), icon: `i-lucide-${name}` }))

function lookOf(row: Partial<LookupRow>): Record<string, unknown> {
  return hasLook.value ? Object.fromEntries(LOOK_FIELDS.map(f => [f, row[f] ?? null])) : {}
}

function draft(row: LookupRow): Record<string, unknown> {
  if (!drafts.has(row.code)) {
    drafts.set(row.code, { name: row.name, sort_order: row.sort_order, is_active: row.is_active, ...lookOf(row), ...Object.fromEntries(props.list.extra_fields.map(f => [f, row[f]])) })
  }

  return drafts.get(row.code)!
}

function changes(row: LookupRow): Record<string, unknown> {
  const d = draft(row)

  return Object.fromEntries(Object.entries(d).filter(([key, value]) => (row[key] ?? null) !== (value === '' ? null : value)))
}

function locked(row: LookupRow, field: string): boolean {
  return row.is_system && props.list.system_locked_fields.includes(field)
}

function fieldType(field: string): 'bool' | 'number' | 'behavior' | 'text' {
  if (field === 'behavior') return 'behavior'
  if (field.startsWith('is_') || field.startsWith('allows_')) return 'bool'
  if (field.endsWith('_length')) return 'number'

  return 'text'
}

async function save(row: LookupRow) {
  const body = changes(row)
  if (!Object.keys(body).length) return
  await runRow(async () => {
    await api.patch(`/lookups/${props.name}/${row.code}`, body)
    toast.add({ title: `${String(body.name ?? row.name)} saved`, color: 'success', icon: 'i-lucide-check' })
    drafts.delete(row.code)
    emit('changed')
  })
}

async function remove(row: LookupRow) {
  await runRow(async () => {
    await api.del(`/lookups/${props.name}/${row.code}`)
    toast.add({ title: `${row.name} deleted`, color: 'neutral' })
    emit('changed')
  })
}

function startAdd() {
  fresh.value = ({ name: '', ...lookOf({ icon: 'i-lucide-tag', tone: 'secondary' }), ...Object.fromEntries(props.list.extra_fields.map(f => [f, fieldType(f) === 'bool' ? false : fieldType(f) === 'number' ? 0 : fieldType(f) === 'behavior' ? BEHAVIORS[props.name]?.[0]?.value : ''])) })
  error.value = null
  adding.value = true
}

async function add() {
  await run(async () => {
    await api.post(`/lookups/${props.name}`, fresh.value)
    toast.add({ title: `${String(fresh.value.name)} added`, color: 'success', icon: 'i-lucide-check' })
    adding.value = false
    emit('changed')
  })
}

/** Below lg each table row becomes a card: cells stack, named by their `data-label`. */
const CELL = 'py-2 pe-2 max-lg:block max-lg:p-0 max-lg:before:mb-1 max-lg:before:block max-lg:before:text-sm max-lg:before:text-muted max-lg:before:content-[attr(data-label)]'
</script>

<template>
  <section class="flex flex-col gap-3 rounded-2xl bg-default p-4 ring ring-line sm:p-5">
    <div class="flex items-center justify-between gap-3">
      <h2 class="font-display text-lg font-bold">
        {{ title }}
      </h2>
      <UButton
        v-if="list.allows_create"
        label="Add"
        icon="i-lucide-plus"
        color="secondary"
        variant="outline"
        @click="startAdd"
      />
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-[15px] max-lg:block lg:min-w-[640px]">
        <thead class="max-lg:hidden">
          <tr class="border-b border-line text-left text-sm text-muted">
            <th class="py-2 pe-2 font-semibold">
              Name
            </th>
            <th
              v-if="hasLook"
              class="py-2 pe-2 font-semibold"
            >
              Icon and color
            </th>
            <th class="w-24 py-2 pe-2 font-semibold">
              Order
            </th>
            <th
              v-for="field in list.extra_fields"
              :key="field"
              class="py-2 pe-2 font-semibold"
            >
              {{ LABELS[field] ?? field }}
            </th>
            <th
              v-if="list.allows_create"
              class="py-2 pe-2 font-semibold"
            >
              On
            </th>
            <th class="py-2">
              <span class="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody class="max-lg:block">
          <tr
            v-for="row in list.rows"
            :key="row.code"
            class="border-b border-muted align-middle max-lg:grid max-lg:grid-cols-2 max-lg:gap-3 max-lg:py-4"
          >
            <td
              data-label="Name"
              :class="CELL"
              class="max-lg:col-span-2"
            >
              <UInput
                v-model="(draft(row).name as string)"
                class="w-full min-w-40"
                :aria-label="`Name of ${row.code}`"
              />
              <UInput
                v-if="hasLook"
                v-model="(draft(row).description as string)"
                placeholder="One-line description"
                size="sm"
                :ui="{ base: 'max-lg:text-base' }"
                class="mt-1 w-full min-w-40"
                :aria-label="`Description of ${row.code}`"
              />
              <span class="text-xs text-muted">{{ row.code }}{{ row.is_system ? ' · system' : '' }}</span>
            </td>
            <td
              v-if="hasLook"
              data-label="Icon and color"
              :class="CELL"
              class="max-lg:col-span-2"
            >
              <div class="flex gap-2">
                <USelectMenu
                  v-model="(draft(row).icon as string)"
                  :items="ICON_ITEMS"
                  value-key="value"
                  :icon="(draft(row).icon as string) || undefined"
                  :search-input="{ placeholder: 'Find icon' }"
                  class="w-40 max-lg:flex-1"
                  :aria-label="`Icon of ${row.code}`"
                />
                <USelect
                  v-model="(draft(row).tone as string)"
                  :items="TONE_ITEMS"
                  class="w-28"
                  :aria-label="`Color of ${row.code}`"
                />
              </div>
            </td>
            <td
              data-label="Order"
              :class="CELL"
            >
              <UInputNumber
                v-model="(draft(row).sort_order as number)"
                :min="0"
                class="w-24"
              />
            </td>
            <td
              v-for="field in list.extra_fields"
              :key="field"
              :data-label="LABELS[field] ?? field"
              :class="CELL"
            >
              <USwitch
                v-if="fieldType(field) === 'bool'"
                v-model="(draft(row)[field] as boolean)"
                :disabled="locked(row, field)"
                :aria-label="LABELS[field] ?? field"
              />
              <UInputNumber
                v-else-if="fieldType(field) === 'number'"
                v-model="(draft(row)[field] as number)"
                :min="0"
                :disabled="locked(row, field)"
                class="w-24"
              />
              <span
                v-else-if="fieldType(field) === 'behavior' && locked(row, field)"
                class="text-sm text-muted"
              >{{ draft(row)[field] }}</span>
              <USelect
                v-else-if="fieldType(field) === 'behavior'"
                v-model="(draft(row)[field] as string)"
                :items="BEHAVIORS[name] ?? []"
                class="w-40"
              />
              <UInput
                v-else
                v-model="(draft(row)[field] as string)"
                :disabled="locked(row, field)"
                class="w-32"
              />
            </td>
            <td
              v-if="list.allows_create"
              data-label="On"
              :class="CELL"
            >
              <USwitch
                v-model="(draft(row).is_active as boolean)"
                :aria-label="`${row.name} in use`"
              />
            </td>
            <td class="py-2 text-right whitespace-nowrap max-lg:col-span-2 max-lg:p-0">
              <UButton
                label="Save"
                color="secondary"
                variant="soft"
                :disabled="!Object.keys(changes(row)).length"
                @click="save(row)"
              />
              <UButton
                v-if="!row.is_system && list.allows_create"
                icon="i-lucide-trash-2"
                :aria-label="`Delete ${row.name}`"
                color="error"
                variant="ghost"
                @click="remove(row)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <form
      v-if="adding"
      class="flex flex-wrap items-end gap-3 rounded-xl bg-sand p-3"
      novalidate
      @submit.prevent="add"
    >
      <UFormField
        label="Name"
        :error="error?.field('name') ?? error?.field('code')"
      >
        <UInput
          v-model="(fresh.name as string)"
          autofocus
        />
      </UFormField>
      <template v-if="hasLook">
        <UFormField
          label="Description"
          :error="error?.field('description')"
        >
          <UInput
            v-model="(fresh.description as string)"
            placeholder="One line"
          />
        </UFormField>
        <UFormField label="Icon">
          <USelectMenu
            v-model="(fresh.icon as string)"
            :items="ICON_ITEMS"
            value-key="value"
            :icon="(fresh.icon as string) || undefined"
            class="w-40"
          />
        </UFormField>
        <UFormField label="Color">
          <USelect
            v-model="(fresh.tone as string)"
            :items="TONE_ITEMS"
            class="w-28"
          />
        </UFormField>
      </template>
      <UFormField
        v-for="field in list.extra_fields"
        :key="field"
        :label="LABELS[field] ?? field"
        :error="error?.field(field)"
      >
        <USwitch
          v-if="fieldType(field) === 'bool'"
          v-model="(fresh[field] as boolean)"
        />
        <UInputNumber
          v-else-if="fieldType(field) === 'number'"
          v-model="(fresh[field] as number)"
          :min="0"
          class="w-24"
        />
        <USelect
          v-else-if="fieldType(field) === 'behavior'"
          v-model="(fresh[field] as string)"
          :items="BEHAVIORS[name] ?? []"
          class="w-44"
        />
        <UInput
          v-else
          v-model="(fresh[field] as string)"
        />
      </UFormField>
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        @click="adding = false"
      />
      <UButton
        type="submit"
        label="Add"
        color="primary"
      />
    </form>
  </section>
</template>
