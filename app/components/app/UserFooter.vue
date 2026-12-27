<script setup lang="ts">
/** Who is signed in, with sign out, on a steel ground. `collapsed`: initials and an icon only (counter header, folded sidebar). */
defineProps<{ collapsed?: boolean }>()

const auth = useAuthStore()
const toast = useToast()

async function signOut() {
  await auth.logout()
  toast.add({ title: 'Signed out', color: 'neutral' })
  await navigateTo('/login')
}
</script>

<template>
  <div
    v-if="auth.user && collapsed"
    class="flex w-full items-center gap-2.5"
  >
    <UAvatar
      :text="auth.user.initials"
      size="lg"
      class="bg-secondary-100 font-bold text-secondary-500"
    />
    <UButton
      icon="i-lucide-log-out"
      aria-label="Sign out"
      square
      color="secondary"
      class="bg-secondary-700 hover:bg-secondary-400"
      @click="signOut"
    />
  </div>

  <div
    v-else-if="auth.user"
    class="flex w-full flex-col gap-2"
  >
    <span class="text-sm text-secondary-200 [@media(max-height:719px)]:sr-only">Signed in as</span>
    <div class="flex items-center gap-3">
      <UAvatar
        :text="auth.user.initials"
        size="xl"
        class="rounded-lg bg-secondary-100"
        :ui="{ fallback: 'font-bold text-secondary-500' }"
      />
      <div class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-[15px] font-semibold text-white">{{ auth.user.name }}</span>
        <span class="truncate text-sm text-secondary-200">{{ auth.user.role_label }}</span>
      </div>
    </div>
    <button
      type="button"
      class="flex min-h-11 items-center self-start rounded-md pe-3 text-[15px] text-white underline underline-offset-4 hover:text-secondary-200 focus-visible:outline-2 focus-visible:outline-white"
      @click="signOut"
    >
      Sign out
    </button>
  </div>
</template>
