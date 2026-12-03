<script setup lang="ts">
defineProps<{ title: string, description?: string, id?: string }>()
</script>

<template>
  <UDashboardPanel
    :id="id"
    :ui="{ body: 'gap-5 sm:gap-6 sm:p-8' }"
  >
    <template #header>
      <UDashboardNavbar
        :title="title"
        :ui="{ title: 'font-display text-2xl font-bold', root: 'bg-concrete' }"
      >
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <slot name="actions" />
        </template>
      </UDashboardNavbar>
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
