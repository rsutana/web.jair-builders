<script setup lang="ts">
/**
 * A titled group of fields in a slide panel form: the heading, then the fields on a tinted box.
 * The panel body around it must be white (`body: 'bg-default'`), or the tint doesn't show.
 */
defineProps<{ title: string }>()

const headingId = useId()
</script>

<template>
  <section
    class="flex flex-col gap-2"
    :aria-labelledby="headingId"
  >
    <div class="flex items-center gap-2">
      <h3
        :id="headingId"
        class="font-display text-lg font-bold"
      >
        {{ title }}
      </h3>
      <!-- Next to the title: a badge, a button. -->
      <slot name="heading" />
    </div>
    <div class="flex flex-col gap-4 rounded-lg bg-concrete p-3 ring ring-line sm:p-4">
      <slot />
    </div>
  </section>
</template>
