<script setup lang="ts">
import type { User } from '~/types/api'
import type { ApiError } from '~/utils/api-error'

definePageMeta({ layout: 'auth' })

const auth = useAuthStore()
const toast = useToast()
const form = reactive({ current_password: '', password: '', password_confirmation: '', pin: '' })
const loading = ref(false)
const error = ref<ApiError | null>(null)

async function submit() {
  loading.value = true
  error.value = null
  try {
    const user = await useApi().put<User>('/me/password', { ...form, pin: form.pin || null })
    auth.setUser({ ...user, permissions: auth.user?.permissions })
    toast.add({ title: 'Password saved', color: 'success', icon: 'i-lucide-check' })
    await navigateTo(auth.landingRoute())
  } catch (caught) {
    error.value = caught as ApiError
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
    <div>
      <h1 class="font-display text-[34px] font-bold">
        Set your password
      </h1>
      <p
        v-if="auth.user?.must_change_password"
        class="mt-1 text-[17px] text-muted"
      >
        You signed in with a temporary password. Choose your own to continue.
      </p>
    </div>
    <UFormField
      label="Current password"
      size="xl"
      :error="error?.field('current_password')"
    >
      <UInput
        v-model="form.current_password"
        type="password"
        autocomplete="current-password"
        size="xl"
        class="w-full"
      />
    </UFormField>
    <UFormField
      label="New password"
      size="xl"
      :error="error?.field('password')"
    >
      <UInput
        v-model="form.password"
        type="password"
        autocomplete="new-password"
        size="xl"
        class="w-full"
      />
    </UFormField>
    <UFormField
      label="Type it again"
      size="xl"
    >
      <UInput
        v-model="form.password_confirmation"
        type="password"
        autocomplete="new-password"
        size="xl"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="auth.canApprove"
      label="Owner PIN (4 digits)"
      help="Clerks ask for this PIN on discounts, voids and refunds. Leave empty to keep the current PIN."
      size="xl"
      :error="error?.field('pin')"
    >
      <UInput
        v-model="form.pin"
        inputmode="numeric"
        maxlength="4"
        type="password"
        autocomplete="off"
        size="xl"
        class="w-full"
      />
    </UFormField>
    <UButton
      type="submit"
      label="Save and continue"
      color="primary"
      size="xl"
      block
      :loading="loading"
      :disabled="!form.current_password || !form.password"
    />
  </form>
</template>
