<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()
const signOutOpen = ref(false)
</script>

<template>
  <div class="flex h-svh flex-col bg-concrete">
    <header class="flex h-16 shrink-0 items-center gap-2 bg-secondary-500 px-3 text-white sm:gap-3">
      <AppLogo class="size-10" />
      <div class="flex min-w-0 flex-1 flex-col">
        <span class="truncate font-display text-base leading-6 font-bold text-white sm:text-lg">{{ auth.user?.name }}</span>
        <span class="truncate text-sm text-secondary-200">{{ auth.user?.role_label }}<span class="max-md:hidden"> · Counter 1</span></span>
      </div>
      <div class="flex shrink-0 items-center gap-2 md:gap-3">
        <UButton
          v-if="auth.can('view-reports')"
          to="/dashboard"
          icon="i-lucide-layout-dashboard"
          label="Back office"
          color="secondary"
          class="bg-secondary-700 hover:bg-secondary-400"
          :ui="{ label: 'max-md:sr-only' }"
        />
        <!-- Clerks see Sales & returns in this layout: the way back, not a link to itself. -->
        <UButton
          v-else-if="route.path === '/sales' && auth.can('use-pos')"
          to="/pos"
          icon="i-lucide-scan-barcode"
          label="Point of sale"
          color="primary"
          :ui="{ label: 'max-md:sr-only' }"
        />
        <UButton
          v-else-if="route.path !== '/sales'"
          to="/sales"
          icon="i-lucide-receipt"
          label="Sales & returns"
          color="secondary"
          class="bg-secondary-700 hover:bg-secondary-400"
          :ui="{ label: 'max-md:sr-only' }"
        />
        <span
          class="h-8 w-px bg-secondary-400 max-sm:hidden"
          aria-hidden="true"
        />
        <!-- Outlined and always with its word: not another page link, and clear without knowing the icon. -->
        <UButton
          icon="i-lucide-log-out"
          label="Sign out"
          color="secondary"
          variant="outline"
          class="bg-transparent text-white ring-secondary-300 hover:bg-secondary-700 active:bg-secondary-700 max-sm:px-3"
          @click="signOutOpen = true"
        />
      </div>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <slot />
    </div>
    <AppSignOutModal v-model:open="signOutOpen" />
  </div>
</template>
