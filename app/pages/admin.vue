<script setup lang="ts">
import type { LookupName, Role, StoreSettings, User } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

definePageMeta({ permission: 'manage-settings' })

type Tab = 'users' | 'roles' | 'rules' | 'business' | 'lists' | 'backups'
type Draft = Omit<StoreSettings, never>

const api = useApi()
const toast = useToast()
const auth = useAuthStore()
const { settings, load } = useStoreSettings()
const lookupsApi = useLookups()
const { lookups, options: lookupOptions } = lookupsApi
const { data: roles, refresh: refreshRoles } = await useAsyncData('roles', () => api.get<Role[]>('/roles'))
const tab = ref<Tab>('users')
const draft = ref<Draft | null>(null)
const saving = ref(false)

const { data: users, refresh: refreshUsers } = await useAsyncData('users', () => api.get<User[]>('/users'))
const { data: numbering } = await useAsyncData('numbering', () => api.get<{ type: string, label: string, next: string }[]>('/settings/numbering'))
const { data: exports, refresh: refreshExports } = await useAsyncData('exports', () => api.get<{ id: number, status: string, requested_by: string, created_at: string, completed_at: string | null }[]>('/exports'))

onMounted(async () => {
  draft.value = { ...(await load(true)) }
})

const tabs = [
  { value: 'users' as const, label: 'Users' },
  { value: 'roles' as const, label: 'Roles' },
  { value: 'rules' as const, label: 'Counter rules' },
  { value: 'business' as const, label: 'Business and tax' },
  { value: 'lists' as const, label: 'Lists' },
  { value: 'backups' as const, label: 'Backups' }
]

const editableLists: { name: LookupName, title: string }[] = [
  { name: 'units', title: 'Units' },
  { name: 'payment-methods', title: 'Payment methods' },
  { name: 'refund-methods', title: 'Refund methods' },
  { name: 'adjustment-reasons', title: 'Stock adjustment reasons' },
  { name: 'customer-types', title: 'Customer types' },
  { name: 'document-types', title: 'Document numbering' },
  { name: 'purchase-order-statuses', title: 'Purchase order statuses' },
  { name: 'sale-statuses', title: 'Sale statuses' },
  { name: 'stock-movement-types', title: 'Stock movement types' },
  { name: 'stock-buckets', title: 'Stock buckets' },
  { name: 'adjustment-modes', title: 'Adjustment modes' },
  { name: 'negative-stock-policies', title: 'Negative stock policies' },
  { name: 'authorization-actions', title: 'Owner PIN actions' }
]

async function reloadLookups() {
  await lookupsApi.load(true)
}

function roleCanApprove(code: string): boolean {
  return roles.value?.find(role => role.code === code)?.permissions.includes('authorize-overrides') ?? false
}

const changed = computed(() => {
  if (!draft.value || !settings.value) return {}
  const diff: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(draft.value)) {
    if ((settings.value as unknown as Record<string, unknown>)[key] !== value) diff[key] = value
  }

  return diff
})
const dirtyCount = computed(() => Object.keys(changed.value).length)

async function save() {
  saving.value = true
  try {
    const result = await api.patch<{ data: StoreSettings, number: string | null }>('/settings', changed.value)
    settings.value = result.data
    draft.value = { ...result.data }
    toast.add({ title: 'Saved', description: result.number ? `Logged as ${result.number}` : undefined, color: 'success', icon: 'i-lucide-check' })
  } catch (caught) {
    toast.add({ title: (caught as ApiError).message, color: 'error' })
  } finally {
    saving.value = false
  }
}

function discard() {
  if (settings.value) draft.value = { ...settings.value }
}

const limitOptions = [0, 3, 5, 10].map(v => ({ value: v, label: v ? `${v}%` : 'None' }))
const negOptions = computed(() => lookupOptions('negative-stock-policies').map(row => ({ value: row.code, label: row.name, sub: row.description ?? undefined })))
const returnOptions = [3, 7, 14].map(d => ({ value: d, label: `${d} days` }))
const pinRules = computed(() => lookupOptions('authorization-actions'))

async function togglePinRule(code: string, value: boolean) {
  try {
    await api.patch(`/lookups/authorization-actions/${code}`, { is_pin_required: value })
    await reloadLookups()
    toast.add({ title: value ? 'Owner PIN now required' : 'Owner PIN no longer required', color: 'neutral' })
  } catch (caught) {
    toast.add({ title: (caught as ApiError).message, color: 'error' })
  }
}

const vatOptions = [{ value: true, label: 'VAT-registered', sub: '12% VAT on sales' }, { value: false, label: 'Non-VAT', sub: 'No VAT line on receipts' }]
const inclOptions = [{ value: false, label: 'VAT-exclusive', sub: 'VAT added on top of prices' }, { value: true, label: 'VAT-inclusive', sub: 'Prices already include VAT' }]

// Users
const adding = ref(false)
const newUser = reactive({ name: '', username: '', email: '', role: 'clerk', pin: '' })
const roleOptions = computed(() => (roles.value ?? []).filter(role => role.is_active).map(role => ({ value: role.code, label: role.name, sub: role.description ?? undefined })))
const userError = ref<ApiError | null>(null)
const secret = ref<{ name: string, password: string } | null>(null)
const pinFor = ref<User | null>(null)
const pinValue = ref('')

async function addUser() {
  userError.value = null
  try {
    const result = await api.post<{ data: User, temporary_password: string }>('/users', { ...newUser, email: newUser.email || null, pin: roleCanApprove(newUser.role) ? newUser.pin : null })
    secret.value = { name: result.data.name, password: result.temporary_password }
    adding.value = false
    Object.assign(newUser, { name: '', username: '', email: '', role: 'clerk', pin: '' })
    refreshUsers()
  } catch (caught) {
    userError.value = caught as ApiError
  }
}

async function toggleActive(user: User) {
  try {
    await api.patch(`/users/${user.id}`, { is_active: !user.is_active })
    toast.add({ title: user.is_active ? `${user.name} deactivated. They can no longer sign in.` : `${user.name} reactivated.`, color: 'neutral' })
    refreshUsers()
  } catch (caught) {
    toast.add({ title: (caught as ApiError).message, color: 'error' })
  }
}

async function resetPassword(user: User) {
  const result = await api.post<{ temporary_password: string }>(`/users/${user.id}/reset-password`)
  secret.value = { name: user.name, password: result.temporary_password }
}

async function savePin() {
  if (!pinFor.value) return
  try {
    await api.put(`/users/${pinFor.value.id}/pin`, { pin: pinValue.value })
    toast.add({ title: `New PIN set for ${pinFor.value.name}`, color: 'success' })
    pinFor.value = null
    pinValue.value = ''
  } catch (caught) {
    toast.add({ title: (caught as ApiError).message, color: 'error' })
  }
}

async function startExport() {
  await api.post('/exports')
  toast.add({ title: 'Export started', description: 'Refresh this list in a moment to download the .zip.', color: 'neutral' })
  refreshExports()
}

const secretOpen = computed({
  get: () => secret.value !== null,
  set: (value) => {
    if (!value) secret.value = null
  }
})
const pinOpen = computed({
  get: () => pinFor.value !== null,
  set: (value) => {
    if (!value) pinFor.value = null
  }
})
</script>

<template>
  <AppPagePanel title="Users and settings">
    <template #toolbar>
      <div class="py-2">
        <UiChipGroup
          v-model="tab"
          :options="tabs"
          label="Settings sections"
        />
      </div>
    </template>

    <template v-if="tab === 'users'">
      <div class="flex justify-end">
        <UButton
          label="Add user"
          icon="i-lucide-user-plus"
          color="secondary"
          @click="adding = !adding"
        />
      </div>
      <form
        v-if="adding"
        class="grid gap-3 rounded-2xl bg-default p-4 ring ring-line sm:grid-cols-2"
        novalidate
        @submit.prevent="addUser"
      >
        <UFormField
          label="Full name"
          :error="userError?.field('name')"
        >
          <UInput
            v-model="newUser.name"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Username"
          :error="userError?.field('username')"
        >
          <UInput
            v-model="newUser.username"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Email"
          hint="optional, for password resets"
          :error="userError?.field('email')"
        >
          <UInput
            v-model="newUser.email"
            type="email"
            class="w-full"
          />
        </UFormField>
        <UFormField
          v-if="roleCanApprove(newUser.role)"
          label="Owner PIN (4 digits)"
          :error="userError?.field('pin')"
        >
          <UInput
            v-model="newUser.pin"
            type="password"
            inputmode="numeric"
            maxlength="4"
            class="w-full"
          />
        </UFormField>
        <div class="sm:col-span-2">
          <UiChipGroup
            v-model="newUser.role"
            :options="roleOptions"
            look="tile"
            label="Role"
          />
        </div>
        <div class="flex justify-end gap-2 sm:col-span-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            @click="adding = false"
          />
          <UButton
            type="submit"
            label="Create user"
            color="primary"
          />
        </div>
      </form>

      <div class="flex flex-col gap-2">
        <div
          v-for="user in users ?? []"
          :key="user.id"
          class="flex flex-wrap items-center gap-3 rounded-2xl bg-default p-4 ring ring-line"
          :class="user.is_active ? '' : 'opacity-65'"
        >
          <UAvatar
            :text="user.initials"
            size="lg"
            class="bg-secondary-100 font-bold text-secondary-500"
          />
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="font-semibold">{{ user.name }} <UBadge
              :label="user.role_label"
              :color="roleCanApprove(user.role) ? 'secondary' : 'neutral'"
              :variant="roleCanApprove(user.role) ? 'solid' : 'soft'"
              class="ms-1"
            /></span>
            <span class="text-sm text-muted">{{ user.email ?? user.username }} · {{ user.is_active ? (user.last_login_at ? `Signed in ${when(user.last_login_at)}` : 'Never signed in') : 'Deactivated' }}</span>
          </div>
          <UButton
            label="Reset password"
            color="neutral"
            variant="outline"
            @click="resetPassword(user)"
          />
          <UButton
            v-if="roleCanApprove(user.role)"
            label="Set PIN"
            color="neutral"
            variant="outline"
            @click="pinFor = user; pinValue = ''"
          />
          <UButton
            v-if="user.id !== auth.user?.id"
            :label="user.is_active ? 'Deactivate' : 'Reactivate'"
            :color="user.is_active ? 'error' : 'success'"
            variant="outline"
            @click="toggleActive(user)"
          />
        </div>
      </div>
    </template>

    <AdminRoleEditor
      v-else-if="tab === 'roles'"
      @changed="() => { refreshRoles(); refreshUsers(); reloadLookups() }"
    />

    <template v-else-if="tab === 'lists' && lookups">
      <p class="text-muted">
        Rename entries, change their order, add your own where a list allows it, or turn entries off. Entries marked “system” are used by the app: their code and behavior stay fixed.
      </p>
      <AdminListEditor
        v-for="item in editableLists"
        :key="item.name"
        :name="item.name"
        :title="item.title"
        :list="lookups[item.name]"
        @changed="reloadLookups"
      />
    </template>

    <template v-else-if="tab === 'rules' && draft">
      <section class="flex flex-col gap-3 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="font-display text-lg font-bold">
          Discount a clerk may give without the Owner PIN
        </h2>
        <UiChipGroup
          v-model="draft.clerk_discount_limit"
          :options="limitOptions"
          label="Clerk discount limit"
        />
      </section>
      <section class="flex flex-col gap-1 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="mb-2 font-display text-lg font-bold">
          Needs the Owner PIN
        </h2>
        <div
          v-for="rule in pinRules"
          :key="rule.code"
          class="flex min-h-14 items-center justify-between gap-3 border-b border-muted py-2"
        >
          <span class="flex flex-col">
            <span class="font-semibold">{{ rule.name }}</span>
            <span class="text-sm text-muted">{{ rule.description }}</span>
          </span>
          <USwitch
            :model-value="rule.is_pin_required"
            size="xl"
            color="success"
            :aria-label="rule.name"
            @update:model-value="(value: boolean) => togglePinRule(rule.code, value)"
          />
        </div>
      </section>
      <section class="flex flex-col gap-3 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="font-display text-lg font-bold">
          Selling below zero stock
        </h2>
        <UiChipGroup
          v-model="draft.negative_stock_policy"
          :options="negOptions"
          look="tile"
          label="Negative stock"
        />
        <h2 class="mt-2 font-display text-lg font-bold">
          Return window
        </h2>
        <UiChipGroup
          v-model="draft.return_window_days"
          :options="returnOptions"
          label="Return window"
        />
      </section>
    </template>

    <template v-else-if="tab === 'business' && draft">
      <section class="grid gap-3 rounded-2xl bg-default p-5 ring ring-line sm:grid-cols-2">
        <UFormField label="Business name">
          <UInput
            v-model="draft.business_name"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Tagline">
          <UInput
            :model-value="draft.business_tagline ?? undefined"
            class="w-full"
            @update:model-value="draft.business_tagline = String($event)"
          />
        </UFormField>
        <UFormField label="TIN">
          <UInput
            :model-value="draft.tin ?? undefined"
            class="w-full"
            @update:model-value="draft.tin = String($event)"
          />
        </UFormField>
        <UFormField label="Address">
          <UInput
            :model-value="draft.address ?? undefined"
            class="w-full"
            @update:model-value="draft.address = String($event)"
          />
        </UFormField>
        <UFormField
          label="Receipt footer"
          class="sm:col-span-2"
        >
          <UInput
            :model-value="draft.receipt_footer ?? undefined"
            class="w-full"
            @update:model-value="draft.receipt_footer = String($event)"
          />
        </UFormField>
      </section>
      <section class="flex flex-col gap-3 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="font-display text-lg font-bold">
          VAT
        </h2>
        <UiChipGroup
          v-model="draft.is_vat_registered"
          :options="vatOptions"
          look="tile"
          label="VAT registration"
        />
        <UiChipGroup
          v-if="draft.is_vat_registered"
          v-model="draft.is_vat_inclusive"
          :options="inclOptions"
          look="tile"
          label="Price includes VAT"
        />
      </section>
      <section class="flex flex-col gap-2 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="font-display text-lg font-bold">
          Next document numbers
        </h2>
        <div
          v-for="row in numbering ?? []"
          :key="row.type"
          class="flex justify-between border-b border-muted py-1.5 text-[15px]"
        >
          <span class="text-muted">{{ row.label }}</span><span class="font-mono font-semibold">{{ row.next }}</span>
        </div>
      </section>
    </template>

    <template v-else-if="tab === 'backups'">
      <section class="flex flex-col gap-3 rounded-2xl bg-default p-5 ring ring-line">
        <h2 class="font-display text-lg font-bold">
          Export all records
        </h2>
        <p class="text-muted">
          A .zip with every table as CSV (passwords and PINs left out). Keep a copy off this computer.
        </p>
        <div class="flex gap-2">
          <UButton
            label="Start export"
            icon="i-lucide-archive"
            color="secondary"
            @click="startExport"
          />
          <UButton
            label="Refresh"
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="outline"
            @click="refreshExports()"
          />
        </div>
        <ul class="flex flex-col gap-1.5">
          <li
            v-for="item in exports ?? []"
            :key="item.id"
            class="flex items-center justify-between gap-3 border-b border-muted py-2 text-[15px]"
          >
            <span>{{ when(item.created_at) }} · {{ item.requested_by }}</span>
            <UButton
              v-if="item.status === 'done'"
              :href="api.url(`/exports/${item.id}/download`)"
              target="_blank"
              label="Download .zip"
              icon="i-lucide-download"
              variant="link"
              color="secondary"
            />
            <UBadge
              v-else
              :label="item.status"
              :color="item.status === 'failed' ? 'error' : 'neutral'"
              variant="soft"
            />
          </li>
        </ul>
      </section>
    </template>

    <div
      v-if="dirtyCount && (tab === 'rules' || tab === 'business')"
      class="sticky bottom-0 flex items-center gap-3 rounded-2xl bg-secondary-500 p-4 text-white shadow-lg"
    >
      <span class="flex-1 font-semibold">{{ dirtyCount }} unsaved change(s)</span>
      <UButton
        label="Discard"
        color="secondary"
        class="bg-secondary-700"
        @click="discard"
      />
      <UButton
        label="Save changes"
        color="primary"
        :loading="saving"
        @click="save"
      />
    </div>

    <UModal
      v-model:open="secretOpen"
      title="Temporary password"
      :description="`Share it with ${secret?.name} in person. It is shown only once; they must change it on first sign-in.`"
    >
      <template #body>
        <div class="rounded-xl bg-sand p-4 text-center font-mono text-2xl font-bold tracking-wider">
          {{ secret?.password }}
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="pinOpen"
      :title="`New PIN for ${pinFor?.name}`"
    >
      <template #body>
        <UInput
          v-model="pinValue"
          type="password"
          inputmode="numeric"
          maxlength="4"
          size="xl"
          class="w-full"
          placeholder="4 digits"
        />
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            @click="pinFor = null"
          />
          <UButton
            label="Save PIN"
            color="primary"
            :disabled="pinValue.length !== 4"
            @click="savePin"
          />
        </div>
      </template>
    </UModal>
  </AppPagePanel>
</template>
