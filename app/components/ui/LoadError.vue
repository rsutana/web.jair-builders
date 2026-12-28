<script setup lang="ts">
/** In place of a list or page that could not be loaded. `naked`: inside a card that already has a box. */
defineProps<{ title: string, naked?: boolean }>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <UEmpty
    icon="i-lucide-cloud-off"
    :title="title"
    description="Check the connection and try again."
    :variant="naked ? 'naked' : undefined"
    :actions="[{ label: 'Try again', color: 'neutral', variant: 'outline', onClick: () => emit('retry') }]"
  />
</template>
