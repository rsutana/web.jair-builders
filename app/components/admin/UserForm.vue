<script setup lang="ts">
import type { Role, Store, User } from '~/types/api'

export interface UserSecret {
  name: string
  kind: 'password' | 'pin'
  value: string
}

/** Adds a user, or edits the given one. `saved` carries the password or PIN to hand over, if there is a new one. */
const props = defineProps<{ user?: User | null, roles: Role[], stores: Store[] }>()
const emit = defineEmits<{ saved: [secret: UserSecret | null], cancel: [] }>()

const api = useApi()
const toast = useToast()
const { busy, error, run } = useAction()

const form = reactive({
  name: props.user?.name ?? '',
  username: props.user?.username ?? '',
  email: props.user?.email ?? '',
  role: props.user?.role ?? 'clerk',
  pin: '',
  mobile: mobileNumber(props.user?.mobile),
  emergency_contact_name: props.user?.emergency_contact_name ?? '',
  emergency_contact_mobile: mobileNumber(props.user?.emergency_contact_mobile),
  notes: props.user?.notes ?? '',
  store_ids: [...(props.user?.store_ids ?? [])]
})

const role = computed(() => props.roles.find(({ code }) => code === form.role))
const isAppLogin = computed(() => role.value?.is_app_login ?? false)
const canApprove = computed(() => role.value?.permissions.includes('authorize-overrides') ?? false)
/** People can't move between roles that sign in with a PIN and roles with a password. */
const roleOptions = computed(() => props.roles
  .filter(({ code, is_active, is_app_login }) => props.user ? code === props.user.role || (is_active && is_app_login === props.user.signs_in_with_pin) : is_active)
  .map(option => ({ ...toTile(option), icon: option.icon ?? 'i-lucide-user-cog' })))

const seesAllStores = computed(() => role.value?.permissions.includes('view-all-stores') ?? false)
/** Closed stores only while the person still belongs to them. */
const storeItems = computed(() => props.stores
  .filter(({ id, is_active }) => is_active || props.user?.store_ids?.includes(id))
  .map(({ id, name, is_active }) => ({ value: id, label: is_active ? name : `${name} (closed)` })))
/** With one store there is nothing to choose: the server puts everyone there. */
const picksStores = computed(() => props.stores.length > 1 && !seesAllStores.value)

function toggleStore(id: number, isOn: boolean) {
  form.store_ids = isOn ? [...form.store_ids, id] : form.store_ids.filter(current => current !== id)
}

const hasLogin = ref(props.user ? props.user.has_app_login : true)
/** The new temporary PIN; empty while an existing one stays. */
const loginPin = ref(props.user ? '' : randomPin())

watch(hasLogin, (on) => {
  loginPin.value = on && !props.user?.has_app_login ? randomPin() : ''
})

/** Left out when nothing changes, `null` takes the login away. */
const loginPinChange = computed(() => {
  if (!isAppLogin.value) return {}
  if (!hasLogin.value) return props.user?.has_app_login ? { login_pin: null } : {}

  return loginPin.value ? { login_pin: loginPin.value } : {}
})

async function save() {
  const common = {
    name: form.name,
    role: form.role,
    emergency_contact_name: form.emergency_contact_name || null,
    emergency_contact_mobile: form.emergency_contact_mobile || null,
    notes: form.notes || null,
    ...(picksStores.value ? { store_ids: form.store_ids } : {}),
    ...(isAppLogin.value ? { mobile: form.mobile || null } : { email: form.email || null }),
    ...loginPinChange.value
  }

  await run(async () => {
    let password: string | null = null

    if (props.user) {
      await api.patch(`/users/${props.user.id}`, common)
    } else {
      const created = await api.post<{ temporary_password: string | null }>('/users', {
        ...common,
        ...(isAppLogin.value ? {} : { username: form.username }),
        pin: canApprove.value ? form.pin : null
      })
      password = created.temporary_password
    }

    const pin = loginPinChange.value.login_pin
    if (!password && !pin) {
      toast.add({ title: `${form.name} saved`, color: 'success', icon: 'i-lucide-check' })
    }
    emit('saved', password ? { name: form.name, kind: 'password', value: password } : pin ? { name: form.name, kind: 'pin', value: pin } : null)
  })
}
</script>

<template>
  <form
    class="flex flex-col gap-7"
    novalidate
    @submit.prevent="save"
  >
    <UiFormSection title="Details">
      <UFormField
        label="Full name"
        required
        :error="error?.field('name')"
      >
        <UInput
          v-model="form.name"
          class="w-full"
          autocomplete="off"
          :autofocus="!user"
        />
      </UFormField>
      <UFormField
        label="Role"
        required
        :error="error?.field('role')"
      >
        <UiChipGroup
          v-model="form.role"
          :options="roleOptions"
          look="tile"
          label="Role"
        />
      </UFormField>
      <UiField
        v-if="picksStores"
        label="Works in"
        required
        info="They see and change only these stores. Someone in several picks one when they open the counter or time in."
        :error="error?.field('store_ids')"
      >
        <div
          role="group"
          aria-label="Works in"
          class="grid gap-2 sm:grid-cols-2"
        >
          <UCheckbox
            v-for="store in storeItems"
            :key="store.value"
            :label="store.label"
            :model-value="form.store_ids.includes(store.value)"
            variant="card"
            color="secondary"
            :ui="{ root: 'items-center bg-default p-3' }"
            @update:model-value="isOn => toggleStore(store.value, isOn === true)"
          />
        </div>
      </UiField>
      <UFormField
        v-if="isAppLogin"
        label="Mobile number"
        :required="hasLogin"
        :error="error?.field('mobile')"
      >
        <UiMobileInput
          v-model="form.mobile"
          autocomplete="off"
          class="w-full"
        />
      </UFormField>
      <div
        v-else
        class="grid grid-cols-1 items-start gap-x-3 gap-y-4 sm:grid-cols-2"
      >
        <UFormField
          label="Username"
          :required="!user"
          :error="error?.field('username')"
        >
          <UInput
            v-model="form.username"
            autocomplete="off"
            class="w-full"
            :disabled="!!user"
          />
        </UFormField>
        <UiField
          label="Email"
          hint="optional"
          info="For password resets. Without one, the Owner resets the password here."
          :error="error?.field('email')"
        >
          <UInput
            v-model="form.email"
            type="email"
            autocomplete="off"
            class="w-full"
          />
        </UiField>
      </div>
      <UiField
        v-if="canApprove && !user"
        label="Owner PIN"
        info="4 digits. Approves discounts, voids and other actions over the clerk limits."
        :error="error?.field('pin')"
      >
        <UiPinInput
          v-model="form.pin"
          :length="4"
          label="Owner PIN"
          can-show
        />
      </UiField>
    </UiFormSection>

    <UiFormSection
      v-if="isAppLogin"
      title="App login"
    >
      <USwitch
        v-model="hasLogin"
        :label="`Give ${role?.name ?? 'Employee'} login`"
        description="Lets them time in and out on their phone and see their own hours"
        color="secondary"
        size="xl"
        :ui="{ root: 'flex-row-reverse justify-between gap-4', wrapper: 'ms-0' }"
      />
      <div
        v-if="hasLogin"
        class="flex flex-col gap-2"
      >
        <span
          id="temporary-pin"
          class="font-semibold"
        >{{ loginPin ? 'Temporary 6-digit PIN' : '6-digit PIN' }}</span>
        <div class="flex gap-2">
          <output
            aria-labelledby="temporary-pin"
            class="flex min-h-14 min-w-0 flex-1 items-center rounded-lg bg-ink px-4 font-mono text-2xl tracking-[0.2em] text-white"
          >{{ loginPin ? spacedPin(loginPin) : '••• •••' }}</output>
          <UButton
            label="New PIN"
            color="neutral"
            variant="outline"
            class="min-h-14"
            @click="loginPin = randomPin()"
          />
        </div>
        <p class="text-sm text-muted">
          <template v-if="loginPin">
            Signs in with the mobile no. above. Hand them this PIN in person; they'll choose their own at first sign-in. No SMS is sent.
          </template>
          <template v-else>
            They have a PIN that nobody else can see. A new one replaces it and signs their phone out.
          </template>
        </p>
        <p
          v-if="error?.field('login_pin')"
          class="text-sm text-error"
        >
          {{ error.field('login_pin') }}
        </p>
      </div>
    </UiFormSection>

    <UiFormSection title="Emergency contact">
      <div class="grid grid-cols-1 items-start gap-x-3 gap-y-4 sm:grid-cols-2">
        <UFormField
          label="Contact name"
          :error="error?.field('emergency_contact_name')"
        >
          <UInput
            v-model="form.emergency_contact_name"
            autocomplete="off"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Mobile number"
          :error="error?.field('emergency_contact_mobile')"
        >
          <UiMobileInput
            v-model="form.emergency_contact_mobile"
            autocomplete="off"
            class="w-full"
          />
        </UFormField>
      </div>
    </UiFormSection>

    <UiFormSection title="Notes">
      <UFormField :error="error?.field('notes')">
        <UTextarea
          v-model="form.notes"
          :rows="4"
          maxlength="2000"
          aria-label="Notes"
          class="w-full"
        />
      </UFormField>
    </UiFormSection>

    <div class="flex justify-end gap-2">
      <UButton
        label="Cancel"
        color="neutral"
        variant="outline"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :label="user ? 'Save changes' : 'Create user'"
        color="primary"
        :loading="busy"
      />
    </div>
  </form>
</template>
