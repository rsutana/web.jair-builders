<script setup lang="ts">
definePageMeta({ layout: 'auth', public: true })

const route = useRoute()
const toast = useToast()
const form = reactive({ password: '', password_confirmation: '' })
const { busy: loading, error, run } = useAction()

async function submit() {
  await run(async () => {
    const response = await useApi().post<{ message: string }>('/reset-password', {
      token: route.query.token,
      email: route.query.email,
      ...form
    })
    toast.add({ title: response.message, color: 'success', icon: 'i-lucide-check' })
    await navigateTo('/login')
  })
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
        Choose a new password
      </h1>
      <p class="mt-1 text-[17px] text-muted">
        Each reset link works for 30 minutes. If yours expired, ask for a new one.
      </p>
    </div>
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
