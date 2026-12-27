<script setup lang="ts">
definePageMeta({ layout: 'auth', public: true, guestOnly: true })

const auth = useAuthStore()
const route = useRoute()

/** Remembered on this device: an employee's phone opens on the PIN, the counter on the password. */
const mode = useLocalStorage<'password' | 'pin'>('sign-in-with', 'password')
const modes = [
  { value: 'password' as const, label: 'Username', sub: 'Owner and clerks', icon: 'i-lucide-user' },
  { value: 'pin' as const, label: 'Mobile no. and PIN', sub: 'Employees', icon: 'i-lucide-smartphone' }
]
const isPin = computed(() => mode.value === 'pin')

const form = reactive({ login: '', password: '', mobile: '', pin: '', remember: true })
const showPassword = ref(false)
const { busy: loading, error, run } = useAction()
const canSubmit = computed(() => isPin.value ? !!form.mobile.trim() && /^\d{6}$/.test(form.pin) : !!form.login.trim() && !!form.password)

watch(mode, () => {
  error.value = null
  showPassword.value = false
})

async function submit() {
  await run(async () => {
    if (isPin.value) {
      await auth.loginWithPin(form.mobile.trim(), form.pin, form.remember)
    } else {
      await auth.login(form.login.trim(), form.password, form.remember)
    }
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : null
    await navigateTo(redirect ?? auth.landingRoute())
  })
  if (error.value) {
    form.password = ''
    form.pin = ''
  }
}
</script>

<template>
  <form
    class="flex flex-col gap-5"
    novalidate
    @submit.prevent="submit"
  >
    <h1 class="font-display text-[34px] font-bold">
      Sign in
    </h1>

    <UiChipGroup
      v-model="mode"
      :options="modes"
      look="tile"
      compact
      label="Sign in with"
    />

    <template v-if="isPin">
      <UFormField
        key="mobile"
        label="Mobile number"
        size="xl"
        :error="!!error?.field('mobile')"
      >
        <UInput
          v-model="form.mobile"
          type="tel"
          autocomplete="username"
          placeholder="0917 800 1122"
          autofocus
          size="xl"
          class="w-full"
          :ui="{ base: 'h-14 text-lg' }"
        />
      </UFormField>

      <UFormField
        key="pin"
        label="6-digit PIN"
        size="xl"
        :error="error?.field('pin')"
      >
        <UiPinInput
          v-model="form.pin"
          :length="6"
          label="6-digit PIN"
          size="lg"
          can-show
        />
      </UFormField>
    </template>

    <template v-else>
      <UFormField
        key="login"
        label="Username or email"
        size="xl"
        :error="!!error?.field('login')"
      >
        <UInput
          v-model="form.login"
          autocomplete="username"
          autofocus
          size="xl"
          class="w-full"
          :ui="{ base: 'h-14 text-lg' }"
        />
      </UFormField>

      <UFormField
        key="password"
        label="Password"
        size="xl"
        :error="error?.field('password')"
      >
        <div class="flex gap-2">
          <UInput
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            size="xl"
            class="flex-1"
            :ui="{ base: 'h-14 text-lg' }"
          />
          <UButton
            :label="showPassword ? 'Hide' : 'Show'"
            color="neutral"
            variant="outline"
            size="xl"
            class="h-14 min-w-22"
            @click="showPassword = !showPassword"
          />
        </div>
      </UFormField>
    </template>

    <UCheckbox
      v-model="form.remember"
      label="Keep me signed in on this device"
      size="xl"
      class="min-h-12 items-center"
    />

    <UButton
      type="submit"
      label="Sign in"
      color="primary"
      size="xl"
      block
      class="h-[60px] text-[19px]"
      :loading="loading"
      :disabled="!canSubmit"
    />

    <p
      v-if="isPin"
      class="text-right text-muted"
    >
      Forgot your PIN? Ask the Owner for a new one.
    </p>
    <div
      v-else
      class="flex justify-end"
    >
      <UButton
        to="/forgot-password"
        label="Forgot password?"
        variant="link"
        color="secondary"
        class="min-h-11"
      />
    </div>
  </form>
</template>
