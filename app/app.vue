<script setup lang="ts">
/** On phones the bottom of the screen holds the main button (View cart, Pay): toasts go on top. */
const isSmall = useMediaQuery('(max-width: 767px)')

useIdleSignOut()
</script>

<template>
  <UApp :toaster="{ position: isSmall ? 'top-center' : 'bottom-center' }">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
