<script setup lang="ts">
const auth = useAuthStore()
</script>

<template>
  <div class="flex h-svh flex-col bg-concrete">
    <header class="flex h-16 shrink-0 items-center gap-3 bg-secondary-500 px-3 text-white">
      <AppLogo class="size-10" />
      <div class="flex min-w-0 flex-col">
        <span class="font-display text-[17px] font-bold">Counter 1 · Main store</span>
        <span class="truncate text-sm text-secondary-200">{{ auth.user?.name }} · {{ auth.user?.role_label }}</span>
      </div>
      <div class="ms-auto flex items-center gap-2">
        <slot name="actions" />
        <UButton
          v-if="auth.can('view-reports')"
          to="/dashboard"
          icon="i-lucide-layout-dashboard"
          label="Back office"
          color="secondary"
          class="bg-secondary-700 hover:bg-secondary-400"
        />
        <UButton
          v-else
          to="/sales"
          icon="i-lucide-receipt"
          label="Sales & returns"
          color="secondary"
          class="bg-secondary-700 hover:bg-secondary-400"
        />
        <AppUserFooter
          dark
          collapsed
        />
      </div>
    </header>
    <div class="min-h-0 flex-1">
      <slot />
    </div>
  </div>
</template>
