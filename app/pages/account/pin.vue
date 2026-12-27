<script setup lang="ts">
import type { User } from '~/types/api'

definePageMeta({ layout: 'auth', permission: 'use-time-clock' })

const auth = useAuthStore()
const toast = useToast()
const form = reactive({ current_pin: '', pin: '', pin_confirmation: '' })
const { busy: loading, error, run } = useAction()

const fields = computed(() => [
  { name: 'current_pin' as const, label: auth.user?.must_change_password ? 'PIN from the Owner' : 'Current PIN' },
  { name: 'pin' as const, label: 'New 6-digit PIN' },
  { name: 'pin_confirmation' as const, label: 'Type it again' }
])
const isComplete = computed(() => fields.value.every(({ name }) => /^\d{6}$/.test(form[name])))

async function submit() {
  await run(async () => {
    auth.setUser(await useApi().put<User>('/me/pin', form))
    toast.add({ title: 'PIN saved', color: 'success', icon: 'i-lucide-check' })
    await navigateTo(auth.landingRoute())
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
        Choose your PIN
      </h1>
      <p
        v-if="auth.user?.must_change_password"
        class="mt-1 text-[17px] text-muted"
      >
        You signed in with a temporary PIN. Choose your own to continue, and keep it to yourself.
      </p>
    </div>
    <UFormField
      v-for="field in fields"
      :key="field.name"
      :label="field.label"
      size="xl"
      :error="error?.field(field.name)"
    >
      <UiPinInput
        v-model="form[field.name]"
        :length="6"
        :label="field.label"
        size="lg"
        can-show
      />
    </UFormField>
    <UButton
      type="submit"
      label="Save and continue"
      color="primary"
      size="xl"
      block
      :loading="loading"
      :disabled="!isComplete"
    />
  </form>
</template>
