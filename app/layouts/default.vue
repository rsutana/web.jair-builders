<script setup lang="ts">
/** Back office, and the employees' two pages. Normal flow instead of Nuxt UI's fixed shell: the browser window is the only page scrollbar. */
const { items } = useNavigation()
const auth = useAuthStore()
const route = useRoute()
const { canPick, storeId } = useStores()
/** Not tall enough for the whole menu with a row of its own for the store picker: it takes the place of the name. */
const isShort = useMediaQuery('(max-height: 879px)')

onMounted(loadNavBadges)
watch([() => route.path, storeId], loadNavBadges)

const navUi = computed(() => ({
  // Short windows (a 768px screen with browser bars): tighter rows, so the menu needs no scrollbar.
  link: `min-h-12 gap-3 px-3 ${canPick.value ? '[@media(max-height:767px)]:min-h-10' : '[@media(max-height:719px)]:min-h-10'} text-[15px] font-medium text-white hover:text-white data-active:text-white before:inset-0 hover:before:bg-secondary-700 data-active:before:bg-secondary-400 data-active:hover:before:bg-secondary-400 in-data-[collapsed=true]:justify-center in-data-[collapsed=true]:px-0`,
  linkLeadingIcon: 'text-white group-hover:text-white group-data-active:text-white',
  linkTrailingBadge: 'bg-primary text-ink font-bold'
}))
</script>

<template>
  <UDashboardGroup
    storage="local"
    class="relative inset-auto min-h-svh overflow-visible"
  >
    <UDashboardSidebar
      collapsible
      :toggle="{ class: 'text-white hover:bg-secondary-700 active:bg-secondary-700' }"
      :ui="{
        // Folded: the 64px rail less 2 × 10px leaves 44px, the logo's width, so everything shares one centre line.
        root: 'sticky top-0 h-svh bg-secondary-500 border-none text-white data-[collapsed=false]:min-w-56',
        content: 'bg-secondary-500 text-white',
        header: 'h-auto py-4 [@media(max-height:767px)]:py-3 in-data-[collapsed=true]:px-2.5',
        body: '[@media(max-height:767px)]:gap-2 [@media(max-height:767px)]:py-1 in-data-[collapsed=true]:px-2.5 [scrollbar-color:var(--color-steel-400)_transparent] [scrollbar-width:thin]',
        footer: 'border-t border-secondary-700 py-3 [@media(max-height:767px)]:py-1.5 in-data-[collapsed=true]:px-2.5'
      }"
    >
      <template #header="{ collapsed }">
        <div class="flex w-full min-w-0 items-center gap-3">
          <AppLogo class="size-11 shrink-0" />
          <AppStorePicker
            v-if="canPick && isShort && !collapsed"
            narrow
            class="min-w-0 flex-1"
          />
          <div
            v-else-if="!collapsed"
            class="flex flex-col"
          >
            <span class="font-display text-base font-bold">Jair Builders, OPC</span>
            <span class="text-sm text-secondary-200">Inventory &amp; POS</span>
          </div>
        </div>
      </template>

      <template #default="{ collapsed }">
        <UButton
          v-if="auth.can('use-pos')"
          to="/pos"
          color="primary"
          size="xl"
          block
          :icon="collapsed ? 'i-lucide-scan-barcode' : undefined"
          :label="collapsed ? undefined : 'Open point of sale'"
          :aria-label="collapsed ? 'Open point of sale' : undefined"
        />
        <AppStorePicker
          v-if="canPick && (!isShort || collapsed)"
          :collapsed="collapsed"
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
          :class="collapsed ? 'flex-col' : ''"
        />
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>
</template>
