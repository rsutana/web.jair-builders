<script setup lang="ts">
import type { LookupName, Role, Store, StoreSettings, User, UserRow } from '~/types/api'
import type { UserSecret } from '~/components/admin/UserForm.vue'

// One page for all sections: unsaved settings survive going from one to another.
definePageMeta({ key: 'admin', permission: 'manage-settings' })

type Draft = Omit<StoreSettings, never>

const route = useRoute()
const api = useApi()
const toast = useToast()
const auth = useAuthStore()
const { settings, load } = useStoreSettings()
const lookupsApi = useLookups()
const { lookups, options: lookupOptions } = lookupsApi
// Each section asks for its own data when it is opened (`SECTION_DATA`), not for that of the others.
const whenOpened = { immediate: false }
const { data: roles, status: rolesStatus, refresh: refreshRoles } = useAsyncData('roles', () => api.get<Role[]>('/roles'), whenOpened)
const draft = ref<Draft | null>(null)
const { busy: saving, run: runSave } = useAction()
const { run } = useAction()

const { data: users, status: usersStatus, refresh: refreshUsers } = useAsyncData('users', () => api.get<UserRow[]>('/users'), whenOpened)
const { data: numbering, status: numberingStatus, refresh: refreshNumbering } = useAsyncData('numbering', () => api.get<{ type: string, label: string, store: string | null, next: string }[]>('/settings/numbering'), whenOpened)
const { data: stores, status: storesStatus, refresh: refreshStores } = useAsyncData('stores', () => api.get<Store[]>('/stores'), whenOpened)
const { hasBranches } = useStores()
const { data: exports, status: exportsStatus, refresh: refreshExports } = useAsyncData('exports', () => api.get<{ id: number, status: string, requested_by: string, created_at: string, completed_at: string | null }[]>('/exports'), whenOpened)

/** A user's line names their role and stores, so the list waits for all three. */
const areUsersReady = computed(() => !!(users.value && roles.value && stores.value))
const haveUsersFailed = computed(() => [usersStatus.value, rolesStatus.value, storesStatus.value].includes('error'))

function reloadUsers() {
  return Promise.all([refreshUsers(), refreshRoles(), refreshStores()])
}

const { error: settingsError, run: runSettings } = useAction({ isSilent: true })

async function loadSettings() {
  const loaded = await runSettings(() => load(true))
  if (loaded) {
    draft.value = { ...loaded }
  }
}

const editableLists: { name: LookupName, title: string }[] = [
  { name: 'units', title: 'Units' },
  { name: 'payment-methods', title: 'Payment methods' },
  { name: 'refund-methods', title: 'Refund methods' },
  { name: 'adjustment-reasons', title: 'Stock adjustment reasons' },
  { name: 'override-reasons', title: 'Owner authorization reasons' },
  { name: 'customer-types', title: 'Customer types' },
  { name: 'document-types', title: 'Document numbering' },
  { name: 'purchase-order-statuses', title: 'Purchase order statuses' },
  { name: 'sale-statuses', title: 'Sale statuses' },
  { name: 'stock-movement-types', title: 'Stock movement types' },
  { name: 'transfer-statuses', title: 'Transfer statuses' },
  { name: 'stock-buckets', title: 'Stock buckets' },
  { name: 'adjustment-modes', title: 'Adjustment modes' },
  { name: 'negative-stock-policies', title: 'Negative stock policies' },
  { name: 'authorization-actions', title: 'Owner PIN actions' },
  { name: 'time-punch-types', title: 'Time clock buttons' },
  { name: 'time-entry-types', title: 'Time entry types' }
]

const { sections, tab } = useTabSections('/admin', [
  { label: 'People', items: [
    { value: 'users', label: 'Users', icon: 'i-lucide-users' },
    { value: 'roles', label: 'Roles', icon: 'i-lucide-shield-check' }
  ] },
  { label: 'Store', items: [
    { value: 'stores', label: 'Stores', icon: 'i-lucide-store' },
    { value: 'rules', label: 'Counter rules', icon: 'i-lucide-sliders-horizontal' },
    { value: 'business', label: 'Business and tax', icon: 'i-lucide-building-2' },
    { value: 'categories', label: 'Product categories', icon: 'i-lucide-tags' },
    { value: 'brands', label: 'Brands', icon: 'i-lucide-badge-check' },
    {
      value: 'lists',
      label: 'Lists',
      icon: 'i-lucide-list-checks',
      children: editableLists.map(({ name, title }) => ({ value: name, label: title, to: `/admin/lists/${name}` }))
    }
  ] },
  { label: 'Data', items: [
    { value: 'backups', label: 'Backups', icon: 'i-lucide-archive' }
  ] }
])
/** Asked again each time the section opens; what was there stays on screen meanwhile. Unsaved settings are kept. */
const SECTION_DATA: Record<string, () => unknown> = {
  users: reloadUsers,
  stores: () => refreshStores(),
  rules: () => draft.value ?? loadSettings(),
  business: () => Promise.all([draft.value ?? loadSettings(), refreshNumbering()]),
  backups: () => refreshExports()
}
watch(tab, section => SECTION_DATA[section]?.(), { immediate: true })

/** The list shown in Lists, kept in the URL (`/admin/lists/units`); unknown opens the first. */
const currentList = computed(() => editableLists.find(list => list.name === route.params.list) ?? editableLists[0]!)

async function reloadLookups() {
  await lookupsApi.load(true)
}

function roleSeesAllStores(code: string): boolean {
  return roles.value?.find(role => role.code === code)?.permissions.includes('view-all-stores') ?? false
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
  const result = await runSave(() => api.patch<{ data: StoreSettings, number: string | null }>('/settings', changed.value))
  if (result) {
    settings.value = result.data
    draft.value = { ...result.data }
    toast.add({ title: 'Saved', description: result.number ? `Logged as ${result.number}` : undefined, color: 'success', icon: 'i-lucide-check' })
  }
}

function discard() {
  if (settings.value) draft.value = { ...settings.value }
}

const limitOptions = [0, 3, 5, 10].map(v => ({ value: v, label: v ? `${v}%` : 'None' }))
const negOptions = computed(() => lookupOptions('negative-stock-policies').map(toTile))
const returnOptions = [3, 7, 14].map(d => ({ value: d, label: `${d} days` }))
const pinRules = computed(() => lookupOptions('authorization-actions'))

async function togglePinRule(code: string, value: boolean) {
  await run(async () => {
    await api.patch(`/lookups/authorization-actions/${code}`, { is_pin_required: value })
    await reloadLookups()
    toast.add({ title: value ? 'Owner PIN now required' : 'Owner PIN no longer required', color: 'neutral' })
  })
}

const vatOptions = [
  { value: true, label: 'VAT-registered', sub: '12% VAT on sales', icon: 'i-lucide-receipt-text', tone: 'secondary' as const },
  { value: false, label: 'Non-VAT', sub: 'No VAT line on receipts', icon: 'i-lucide-receipt', tone: 'neutral' as const }
]
const inclOptions = [
  { value: false, label: 'VAT-exclusive', sub: 'VAT added on top of prices', icon: 'i-lucide-plus', tone: 'secondary' as const },
  { value: true, label: 'VAT-inclusive', sub: 'Prices already include VAT', icon: 'i-lucide-equal', tone: 'secondary' as const }
]

// Users
/** The panel adds a user, or edits the one that was opened: notes and emergency contact are not in the list. */
const { row: openedUser, record: editingUser, isOpen: userFormOpen, open: openUser, openNew: addUser, close: closeUserForm } = useRecordPanel<UserRow, User>(id => `/users/${id}`)
const secret = ref<UserSecret | null>(null)
const pinFor = ref<UserRow | null>(null)
const pinValue = ref('')
const secretOpen = useOpenWhile(secret)
const pinOpen = useOpenWhile(pinFor)

function onUserSaved(created: UserSecret | null) {
  closeUserForm()
  secret.value = created
  refreshUsers()
}

function userLine(user: UserRow): string {
  const login = user.signs_in_with_pin ? (user.has_app_login ? mobileNumber(user.mobile) : 'No app login') : user.email ?? user.username

  const works = !hasBranches.value ? '' : roleSeesAllStores(user.role) ? 'All stores · ' : `${stores.value?.filter(({ id }) => user.store_ids?.includes(id)).map(({ name }) => name).join(', ') || 'No store'} · `

  return `${works}${login} · ${user.is_active ? (user.last_login_at ? `Signed in ${when(user.last_login_at)}` : 'Never signed in') : 'Deactivated'}`
}

async function toggleActive(user: UserRow) {
  await run(async () => {
    await api.patch(`/users/${user.id}`, { is_active: !user.is_active })
    toast.add({ title: user.is_active ? `${user.name} deactivated. They can no longer sign in.` : `${user.name} reactivated.`, color: 'neutral' })
    refreshUsers()
  })
}

async function resetPassword(user: UserRow) {
  const result = await run(() => api.post<{ temporary_password: string }>(`/users/${user.id}/reset-password`))
  if (result) {
    secret.value = { name: user.name, kind: 'password', value: result.temporary_password }
  }
}

async function savePin() {
  const user = pinFor.value
  if (!user) return
  await run(async () => {
    await api.put(`/users/${user.id}/pin`, { pin: pinValue.value })
    toast.add({ title: `New PIN set for ${user.name}`, color: 'success' })
    pinFor.value = null
    pinValue.value = ''
  })
}

async function startExport() {
  await run(async () => {
    await api.post('/exports')
    toast.add({ title: 'Export started', description: 'Refresh this list in a moment to download the .zip.', color: 'neutral' })
    refreshExports()
  })
}
</script>

<template>
  <AppPagePanel title="Users and settings">
    <div class="flex flex-col gap-5 xl:grid xl:grid-cols-[240px_1fr]">
      <UiSideNav
        label="Settings sections"
        :groups="sections"
        :active="tab"
        :active-child="currentList.name"
      />

      <div class="flex min-w-0 flex-col gap-4">
        <template v-if="tab === 'users'">
          <div class="flex justify-end">
            <UButton
              label="Add user"
              icon="i-lucide-user-plus"
              color="secondary"
              :disabled="!areUsersReady"
              @click="addUser"
            />
          </div>

          <UiLoadError
            v-if="haveUsersFailed"
            title="Users could not be loaded"
            @retry="reloadUsers"
          />
          <UiListSkeleton v-else-if="!areUsersReady" />
          <div
            v-else
            class="flex flex-col gap-2"
          >
            <div
              v-for="user in users"
              :key="user.id"
              class="flex flex-wrap items-center gap-3 rounded-2xl bg-default p-4 ring ring-line"
              :class="user.is_active ? '' : 'opacity-65'"
            >
              <UAvatar
                :text="user.initials"
                size="lg"
                class="bg-secondary-100 font-bold text-secondary-500"
              />
              <div class="flex min-w-0 flex-1 flex-col max-sm:basis-full">
                <span class="font-semibold">{{ user.name }} <UBadge
                  :label="user.role_label"
                  :color="roleCanApprove(user.role) ? 'secondary' : 'neutral'"
                  :variant="roleCanApprove(user.role) ? 'solid' : 'soft'"
                  class="ms-1"
                /></span>
                <span class="text-sm text-muted">{{ userLine(user) }}</span>
              </div>
              <UButton
                label="Edit"
                color="neutral"
                variant="outline"
                :aria-label="`Edit ${user.name}`"
                @click="openUser(user)"
              />
              <UButton
                v-if="!user.signs_in_with_pin"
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
          @changed="reloadLookups"
        />

        <UiLoadError
          v-else-if="tab === 'stores' && storesStatus === 'error'"
          title="Stores could not be loaded"
          @retry="refreshStores()"
        />
        <AdminStoreEditor
          v-else-if="tab === 'stores'"
          :loading="!stores"
          :stores="stores ?? []"
          :reload="refreshStores"
        />

        <AdminCategoryEditor v-else-if="tab === 'categories'" />

        <AdminBrandEditor v-else-if="tab === 'brands'" />

        <template v-else-if="tab === 'lists' && lookups">
          <p class="text-muted">
            Drag an entry by its handle to change the order; it is saved right away. Rename entries, add your own where a list allows it, or turn entries off. Entries marked “system” are used by the app: their code and behavior stay fixed.
          </p>
          <AdminListEditor
            :key="currentList.name"
            :name="currentList.name"
            :title="currentList.title"
            :list="lookups[currentList.name]"
            @changed="reloadLookups"
          />
        </template>

        <template v-else-if="(tab === 'rules' || tab === 'business') && !draft">
          <UiLoadError
            v-if="settingsError"
            title="Settings could not be loaded"
            @retry="loadSettings"
          />
          <template v-else>
            <div
              v-for="section in 3"
              :key="section"
              class="rounded-2xl bg-default px-5 py-3 ring ring-line"
            >
              <UiListSkeleton
                look="line"
                :rows="3"
              />
            </div>
          </template>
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
          <p
            v-if="hasBranches"
            class="text-muted"
          >
            For the whole company. A store’s own address, TIN and receipt footer are set in Stores.
          </p>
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
              Next document numbers{{ hasBranches && numbering ? `, ${numbering.find(row => row.store)?.store ?? ''}` : '' }}
            </h2>
            <UiLoadError
              v-if="numberingStatus === 'error'"
              title="The numbers could not be loaded"
              naked
              @retry="refreshNumbering()"
            />
            <UiListSkeleton
              v-else-if="!numbering"
              look="line"
            />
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
              A .zip with every table as CSV (passwords and PINs left out). Keep a copy off this computer: files here are deleted after 7 days.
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
            <UiLoadError
              v-if="exportsStatus === 'error'"
              title="The exports could not be loaded"
              naked
              @retry="refreshExports()"
            />
            <UiListSkeleton
              v-else-if="!exports"
              look="line"
              :rows="3"
            />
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
                  :label="item.status === 'expired' ? 'Deleted after 7 days' : item.status"
                  :color="item.status === 'failed' ? 'error' : 'neutral'"
                  variant="soft"
                />
              </li>
            </ul>
          </section>
        </template>

        <div
          v-if="dirtyCount && (tab === 'rules' || tab === 'business')"
          class="sticky bottom-4 z-10 flex items-center gap-3 rounded-2xl bg-secondary-500 p-4 text-white shadow-lg"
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
      </div>
    </div>

    <USlideover
      v-model:open="userFormOpen"
      :title="openedUser ? `Edit ${openedUser.name}` : 'Add user'"
      :ui="{ content: 'sm:max-w-xl', body: 'bg-default' }"
    >
      <template #body>
        <UiPanelSkeleton v-if="openedUser && !editingUser" />
        <AdminUserForm
          v-else
          :key="editingUser?.id ?? 'new'"
          :user="editingUser"
          :roles="roles ?? []"
          :stores="stores ?? []"
          @saved="onUserSaved"
          @cancel="closeUserForm"
        />
      </template>
    </USlideover>

    <UModal
      v-model:open="secretOpen"
      :title="secret?.kind === 'pin' ? 'Temporary PIN' : 'Temporary password'"
      :description="`Share it with ${secret?.name} in person. It is shown only once; they must change it on first sign-in.`"
    >
      <template #body>
        <div class="rounded-xl bg-sand p-4 text-center font-mono text-2xl font-bold tracking-wider">
          {{ secret?.kind === 'pin' ? spacedPin(secret.value) : secret?.value }}
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="pinOpen"
      :title="`New PIN for ${pinFor?.name}`"
    >
      <template #body>
        <UiPinInput
          v-model="pinValue"
          :length="4"
          label="New 4-digit PIN"
          can-show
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
