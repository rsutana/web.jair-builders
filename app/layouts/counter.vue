<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()
</script>

<template>
  <div class="flex h-svh flex-col bg-concrete">
    <header class="flex h-16 shrink-0 items-center gap-3 bg-secondary-500 px-3 text-white">
      <AppLogo class="size-10" />
      <div class="flex min-w-0 flex-col max-sm:hidden">
        <span class="truncate font-display text-[17px] font-bold">Counter 1 · Main store</span>
        <span class="truncate text-sm text-secondary-200">{{ auth.user?.name }} · {{ auth.user?.role_label }}</span>
      </div>
      <div class="ms-auto flex shrink-0 items-center gap-2">
        <slot name="actions" />
        <UButton
          v-if="auth.can('view-reports')"
          to="/dashboard"
          icon="i-lucide-layout-dashboard"
          label="Back office"
          color="secondary"
          class="min-h-10 bg-secondary-700 hover:bg-secondary-400"
          :ui="{ label: 'max-md:sr-only' }"
        />
        <!-- Clerks see Sales & returns in this layout: the way back, not a link to itself. -->
        <UButton
          v-else-if="route.path === '/sales' && auth.can('use-pos')"
          to="/pos"
          icon="i-lucide-scan-barcode"
          label="Point of sale"
          color="primary"
          class="min-h-10"
          :ui="{ label: 'max-md:sr-only' }"
        />
        <UButton
          v-else-if="route.path !== '/sales'"
          to="/sales"
          icon="i-lucide-receipt"
          label="Sales & returns"
          color="secondary"
          class="min-h-10 bg-secondary-700 hover:bg-secondary-400"
          :ui="{ label: 'max-md:sr-only' }"
        />
        <AppUserFooter collapsed />
      </div>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <slot />
    </div>
  </div>
</template>
