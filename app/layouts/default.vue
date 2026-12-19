<script setup lang="ts">
const { items } = useNavigation()
const badges = useNavBadges()
const auth = useAuthStore()
const route = useRoute()

async function loadBadges() {
  if (auth.can('view-reports')) {
    badges.value = await useApi().get<{ stock: number, purchasing: number }>('/nav-counts').catch(() => badges.value)
  }
}

onMounted(loadBadges)
watch(() => route.path, loadBadges)

const navUi = {
  link: 'min-h-12 px-3 text-[15px] font-semibold text-white hover:text-white data-active:text-ink before:inset-0 hover:before:bg-secondary-700 data-active:before:bg-concrete data-active:hover:before:bg-concrete',
  linkLeadingIcon: 'text-white group-hover:text-white group-data-active:text-ink',
  linkTrailingBadge: 'bg-primary text-ink font-bold'
}
</script>

<template>
  <UDashboardGroup storage="local">
    <UDashboardSidebar
      collapsible
      :toggle="{ class: 'text-white hover:bg-secondary-700 active:bg-secondary-700' }"
      :ui="{
        root: 'bg-secondary-500 border-none text-white data-[collapsed=false]:min-w-56',
        content: 'bg-secondary-500 text-white',
        header: 'h-auto py-4',
        footer: 'border-t border-secondary-700 py-3'
      }"
    >
      <template #header="{ collapsed }">
        <div class="flex items-center gap-3">
          <AppLogo class="size-11" />
          <div
            v-if="!collapsed"
            class="flex flex-col"
          >
            <span class="font-display text-base font-bold">Jair Builders, OPC</span>
            <span class="text-sm text-secondary-200">Inventory &amp; POS</span>
          </div>
        </div>
      </template>

      <template #default="{ collapsed }">
        <UButton
          to="/pos"
          color="primary"
          size="xl"
          block
          :icon="collapsed ? 'i-lucide-scan-barcode' : undefined"
          :label="collapsed ? undefined : 'Open point of sale'"
          :aria-label="collapsed ? 'Open point of sale' : undefined"
        />
        <UNavigationMenu
          :collapsed="collapsed"
          :items="items"
          orientation="vertical"
          color="neutral"
          :highlight="false"
          :ui="navUi"
        />
      </template>

      <template #footer="{ collapsed }">
        <AppUserFooter
          :collapsed="collapsed"
          dark
        />
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>
</template>
