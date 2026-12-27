<script setup lang="ts">
/** Asks before signing out. Signing out empties the counter cart, so the next person never gets it or its Owner approvals. */
const open = defineModel<boolean>('open', { default: false })

const auth = useAuthStore()
const pos = usePosStore()
const toast = useToast()
const { busy, error, run } = useAction()

const title = computed(() => auth.user ? `Sign out ${auth.user.name}?` : 'Sign out?')
const description = computed(() => pos.isEmpty
  ? 'The next person signs in with their own account.'
  : `The current sale has ${pos.lines.length} item(s) and will be cleared. To keep it, stay signed in and hold the sale first.`)

async function signOut() {
  await run(() => auth.logout())
  open.value = false
  pos.clear()
  if (!error.value) {
    toast.add({ title: 'Signed out', color: 'neutral' })
  }
  await navigateTo('/login')
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="description"
  >
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          label="Stay signed in"
          color="neutral"
          variant="outline"
          size="xl"
          :disabled="busy"
          @click="open = false"
        />
        <UButton
          label="Sign out"
          icon="i-lucide-log-out"
          :color="pos.isEmpty ? 'secondary' : 'error'"
          size="xl"
          :loading="busy"
          @click="signOut"
        />
      </div>
    </template>
  </UModal>
</template>
