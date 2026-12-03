<script setup lang="ts">
import type { ApiError } from '~/utils/api-error'

definePageMeta({ layout: 'auth', public: true, guestOnly: true })

const auth = useAuthStore()
const route = useRoute()

const form = reactive({ login: '', password: '', remember: true })
const showPassword = ref(false)
const loading = ref(false)
const error = ref<ApiError | null>(null)

async function submit() {
  error.value = null
  loading.value = true
  try {
    await auth.login(form.login.trim(), form.password, form.remember)
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : null
    await navigateTo(redirect ?? auth.landingRoute())
  } catch (caught) {
    error.value = caught as ApiError
    form.password = ''
  } finally {
    loading.value = false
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

    <UFormField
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

    <UAlert
      v-if="error && !error.field('password')"
      role="alert"
      color="error"
      variant="soft"
      :title="error.field('login') ?? error.message"
    />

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
      :disabled="!form.login.trim() || !form.password"
    />

    <div class="flex justify-end">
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
