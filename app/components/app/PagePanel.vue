<script setup lang="ts">
/** Back-office page: the browser window scrolls, the title bar stays. Stick things below it at `top-(--ui-header-height)`. */
defineProps<{ title: string, description?: string, id?: string }>()

/** Phones: the actions get their own row, or they would cover the title. */
const isSmall = useMediaQuery('(max-width: 767px)')
</script>

<template>
  <UDashboardPanel
    :id="id"
    :ui="{ body: 'overflow-visible gap-5 sm:gap-6 sm:p-8 max-xl:*:shrink-0' }"
  >
    <template #header>
      <UDashboardNavbar
        :title="title"
        :ui="{ title: 'font-display text-xl font-bold sm:text-2xl', root: 'sticky top-0 z-20 bg-concrete' }"
      >
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <slot
            v-if="!isSmall"
            name="actions"
          />
        </template>
      </UDashboardNavbar>
      <div
        v-if="isSmall && $slots.actions"
        class="flex shrink-0 gap-2 border-b border-default bg-concrete px-4 py-2 *:min-w-0 *:flex-1 print:hidden"
      >
        <slot name="actions" />
      </div>
      <UDashboardToolbar
        v-if="$slots.toolbar"
        class="bg-concrete"
      >
        <slot name="toolbar" />
      </UDashboardToolbar>
    </template>

    <template #body>
      <p
        v-if="description"
        class="-mt-2 text-base text-muted"
      >
        {{ description }}
      </p>
      <slot />
    </template>
  </UDashboardPanel>
</template>
