<script setup lang="ts">
import type { Permission } from '~/types/api'

/** Shows the slot to users with the permission, and "Restricted" — never a blank — to everyone else. */
defineProps<{ can?: Permission }>()

const auth = useAuthStore()
</script>

<template>
  <slot v-if="auth.can(can ?? 'view-cost')" />
  <span
    v-else
    class="inline-flex items-center gap-1 text-sm text-muted"
  >
    <UIcon
      name="i-lucide-lock"
      class="size-3.5"
    />
    Restricted
  </span>
</template>
