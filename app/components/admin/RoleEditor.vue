<script setup lang="ts">
import type { PermissionRow, Role } from '~/types/api'

/**
 * Roles and the permissions each one grants. The Owner role always has everything.
 */
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const toast = useToast()
const { rows } = useLookups()
const roles = ref<Role[]>([])
const editing = ref<string | 'new' | null>(null)
const form = reactive({ name: '', description: '', permissions: [] as string[], is_active: true })
const { busy, error, run } = useAction()
const { run: runRemove } = useAction()

const { error: loadError, run: runLoad } = useAction()

async function load() {
  roles.value = await runLoad(() => api.get<Role[]>('/roles')) ?? roles.value
}
onMounted(load)

/** Roles that sign in with a PIN may only use the employee screens, and those screens are only for them. */
const EMPLOYEE_GROUP = 'Employee'
const isAppLogin = computed(() => roles.value.find(role => role.code === editing.value)?.is_app_login ?? false)

const groups = computed(() => {
  const byGroup = new Map<string, PermissionRow[]>()
  for (const permission of rows('permissions')) {
    byGroup.set(permission.group, [...(byGroup.get(permission.group) ?? []), permission])
  }

  return [...byGroup.entries()].filter(([group]) => (group === EMPLOYEE_GROUP) === isAppLogin.value)
})

function edit(role: Role | null) {
  error.value = null
  editing.value = role?.code ?? 'new'
  Object.assign(form, role
    ? { name: role.name, description: role.description ?? '', permissions: [...role.permissions], is_active: role.is_active }
    : { name: '', description: '', permissions: ['use-pos', 'view-own-sales'], is_active: true })
}

function toggle(code: string, on: boolean) {
  form.permissions = on ? [...new Set([...form.permissions, code])] : form.permissions.filter(p => p !== code)
}

async function save() {
  await run(async () => {
    if (editing.value === 'new') {
      await api.post('/roles', form)
    } else {
      const role = roles.value.find(r => r.code === editing.value)
      await api.patch(`/roles/${editing.value}`, role?.code === 'owner' ? { name: form.name, description: form.description } : form)
    }
    toast.add({ title: `${form.name} saved`, color: 'success', icon: 'i-lucide-check' })
    editing.value = null
    await load()
    emit('changed')
  })
}

async function remove(role: Role) {
  await runRemove(async () => {
    await api.del(`/roles/${role.code}`)
    toast.add({ title: `${role.name} deleted`, color: 'neutral' })
    await load()
    emit('changed')
  })
}

const isOwnerRole = computed(() => editing.value === 'owner')
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex justify-end">
      <UButton
        label="Add role"
        icon="i-lucide-plus"
        color="secondary"
        @click="edit(null)"
      />
    </div>
    <UiLoadError
      v-if="loadError && !roles.length"
      title="Roles could not be loaded"
      @retry="load"
    />
    <UiListSkeleton v-else-if="!roles.length" />
    <div
      v-for="role in roles"
      :key="role.code"
      class="flex flex-wrap items-center gap-3 rounded-2xl bg-default p-4 ring ring-line"
      :class="role.is_active ? '' : 'opacity-65'"
    >
      <div class="flex min-w-0 flex-1 flex-col max-sm:basis-full">
        <span class="font-semibold">{{ role.name }} <span class="text-sm font-normal text-muted">· {{ role.user_count ?? 0 }} user(s)</span></span>
        <span class="text-sm text-muted">{{ role.code === 'owner' ? 'Every permission' : `${role.permissions.length} permission(s)` }}{{ role.description ? ` · ${role.description}` : '' }}</span>
      </div>
      <UButton
        label="Edit"
        color="neutral"
        variant="outline"
        @click="edit(role)"
      />
      <UButton
        v-if="!role.is_system"
        icon="i-lucide-trash-2"
        :aria-label="`Delete ${role.name}`"
        color="error"
        variant="ghost"
        @click="remove(role)"
      />
    </div>

    <USlideover
      :open="editing !== null"
      :title="editing === 'new' ? 'New role' : `Edit ${form.name}`"
      :ui="{ content: 'max-w-xl', body: 'bg-default' }"
      @update:open="(value: boolean) => { if (!value) editing = null }"
    >
      <template #body>
        <form
          class="flex flex-col gap-7"
          novalidate
          @submit.prevent="save"
        >
          <UiFormSection title="Details">
            <UFormField
              label="Name"
              :error="error?.field('name') ?? error?.field('code')"
            >
              <UInput
                v-model="form.name"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Description">
              <UInput
                v-model="form.description"
                class="w-full"
              />
            </UFormField>
            <USwitch
              v-if="!isOwnerRole"
              v-model="form.is_active"
              label="Role in use"
            />
          </UiFormSection>
          <UAlert
            v-if="isOwnerRole"
            color="info"
            variant="soft"
            title="The Owner role always has every permission and stays active."
          />
          <template v-else>
            <UiFormSection
              v-for="[group, permissions] in groups"
              :key="group"
              :title="group"
            >
              <div class="flex flex-col gap-1">
                <UCheckbox
                  v-for="permission in permissions"
                  :key="permission.code"
                  :model-value="form.permissions.includes(permission.code)"
                  :label="permission.name"
                  :description="permission.description ?? undefined"
                  class="min-h-11"
                  @update:model-value="(value: boolean | 'indeterminate') => toggle(permission.code, value === true)"
                />
              </div>
            </UiFormSection>
          </template>
          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              @click="editing = null"
            />
            <UButton
              type="submit"
              label="Save role"
              color="primary"
              :loading="busy"
            />
          </div>
        </form>
      </template>
    </USlideover>
  </div>
</template>
