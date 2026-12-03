<script setup lang="ts">
import type { ApiError } from '~/utils/api-error'

definePageMeta({ layout: 'auth', public: true })

const route = useRoute()
const toast = useToast()
const form = reactive({ password: '', password_confirmation: '' })
const loading = ref(false)
const error = ref<ApiError | null>(null)

async function submit() {
  loading.value = true
  error.value = null
  try {
    const response = await useApi().post<{ message: string }>('/reset-password', {
      token: route.query.token,
      email: route.query.email,
      ...form
    })
    toast.add({ title: response.message, color: 'success', icon: 'i-lucide-check' })
    await navigateTo('/login')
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
    <h1 class="font-display text-[34px] font-bold">
      Choose a new password
    </h1>
    <UAlert
      v-if="error?.field('email')"
      color="error"
      variant="soft"
      :title="error.field('email')"
      description="Ask for a new reset link; each one expires after 30 minutes."
    />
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
    <UButton
      type="submit"
      label="Save password"
      color="primary"
      size="xl"
      block
      :loading="loading"
      :disabled="!form.password || !form.password_confirmation"
    />
  </form>
</template>
