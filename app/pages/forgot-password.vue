<script setup lang="ts">
import type { ApiError } from '~/utils/api-error'

definePageMeta({ layout: 'auth', public: true, guestOnly: true })

const email = ref('')
const sent = ref<string | null>(null)
const loading = ref(false)
const error = ref<ApiError | null>(null)

async function submit() {
  loading.value = true
  error.value = null
  try {
    const response = await useApi().post<{ message: string }>('/forgot-password', { email: email.value.trim() })
    sent.value = response.message
  } catch (caught) {
    error.value = caught as ApiError
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <h1 class="font-display text-[34px] font-bold">
      Reset password
    </h1>

    <template v-if="sent">
      <p class="text-[17px] text-muted">
        {{ sent }} The Owner can also reset it from Users.
      </p>
      <UButton
        to="/login"
        label="Back to sign in"
        color="secondary"
        size="xl"
        block
      />
    </template>

    <form
      v-else
      class="flex flex-col gap-5"
      novalidate
      @submit.prevent="submit"
    >
      <p class="text-[17px] text-muted">
        Enter the email on your account. Accounts without an email are reset by the Owner from Users.
      </p>
      <UFormField
        label="Email"
        size="xl"
        :error="error?.field('email') ?? (error && !error.isValidation ? error.message : undefined)"
      >
        <UInput
          v-model="email"
          type="email"
          autocomplete="email"
          size="xl"
          class="w-full"
          :ui="{ base: 'h-14 text-lg' }"
        />
      </UFormField>
      <UButton
        type="submit"
        label="Send reset link"
        color="primary"
        size="xl"
        block
        :loading="loading"
        :disabled="!email.trim()"
      />
      <UButton
        to="/login"
        label="Back to sign in"
        color="neutral"
        variant="outline"
        size="xl"
        block
      />
    </form>
  </div>
</template>
