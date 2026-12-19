<script setup lang="ts">
const now = ref(new Date())
useIntervalFn(() => {
  now.value = new Date()
}, 30_000)
const today = computed(() => new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }).format(now.value))
const time = computed(() => new Intl.DateTimeFormat('en-PH', { hour: '2-digit', minute: '2-digit', hour12: false }).format(now.value))
</script>

<template>
  <div class="flex min-h-svh flex-col bg-concrete lg:flex-row">
    <aside class="flex flex-col justify-between gap-8 bg-secondary-500 p-5 text-white sm:p-8 lg:w-[520px] lg:p-14">
      <div class="flex items-center gap-4">
        <AppLogo class="size-12 sm:size-16" />
        <div>
          <div class="font-display text-xl font-bold sm:text-2xl">
            Jair Builders, OPC
          </div>
          <div class="text-sm text-secondary-200">
            General Building | General Engineering
          </div>
        </div>
      </div>
      <div class="hidden flex-col gap-3.5 lg:flex">
        <div class="font-display text-4xl leading-tight font-bold">
          Main store
        </div>
        <div class="text-[17px] text-secondary-200">
          {{ today }} · {{ time }}
        </div>
      </div>
      <div class="hidden text-sm text-secondary-200 lg:block">
        Internal system. Accounts are created by the Owner.
      </div>
    </aside>
    <main class="flex flex-1 items-center justify-center p-6">
      <div class="w-full max-w-[480px]">
        <slot />
      </div>
    </main>
  </div>
</template>
