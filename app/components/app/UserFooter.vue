<script setup lang="ts">
defineProps<{ collapsed?: boolean, dark?: boolean }>()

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
    v-if="auth.user"
    class="flex w-full items-center gap-2.5"
  >
    <UAvatar
      :text="auth.user.initials"
      size="lg"
      class="bg-secondary-100 font-bold text-secondary-500"
    />
    <div
      v-if="!collapsed"
      class="flex min-w-0 flex-1 flex-col"
    >
      <span
        class="truncate text-[15px] font-semibold"
        :class="dark ? 'text-white' : 'text-highlighted'"
      >{{ auth.user.name }}</span>
      <span
        class="text-sm"
        :class="dark ? 'text-secondary-200' : 'text-muted'"
      >{{ auth.user.role_label }}</span>
    </div>
    <UButton
      icon="i-lucide-log-out"
      aria-label="Sign out"
      square
      :color="dark ? 'secondary' : 'neutral'"
      :variant="dark ? 'solid' : 'outline'"
      :class="dark ? 'bg-secondary-700 hover:bg-secondary-400' : ''"
      @click="signOut"
    />
  </div>
</template>
