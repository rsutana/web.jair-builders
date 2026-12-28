<script setup lang="ts">
/** Who is signed in, with sign out, in the sidebar. `collapsed`: initials and an icon only (folded sidebar). */
defineProps<{ collapsed?: boolean }>()

const auth = useAuthStore()
const signOutOpen = ref(false)
</script>

<template>
  <div
    v-if="auth.user"
    class="flex w-full"
    :class="collapsed ? 'items-center gap-2.5' : 'flex-col gap-2'"
  >
    <template v-if="collapsed">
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
        @click="signOutOpen = true"
      />
    </template>

    <template v-else>
      <span class="text-sm text-secondary-200 [@media(max-height:799px)]:sr-only">Signed in as</span>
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
        @click="signOutOpen = true"
      >
        Sign out
      </button>
    </template>

    <AppSignOutModal v-model:open="signOutOpen" />
  </div>
</template>
