<script setup lang="ts">
/**
 * `UFormField` that keeps a field's explanation behind an (i) next to the label instead of
 * help text under the input, so fields in one row stay aligned. A popover (not a tooltip)
 * so it opens on tap at the touch counter. Every other UFormField prop is passed through.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  label?: string
  info?: string
  required?: boolean
  ui?: Record<string, string>
}>()

// With `info` the label slot draws its own asterisk (before the icon), so hide Nuxt UI's ::after one.
const fieldUi = computed(() => props.info && props.required
  ? { ...props.ui, label: ['after:content-none', props.ui?.label].filter(Boolean).join(' ') }
  : props.ui)
</script>

<template>
  <UFormField
    v-bind="$attrs"
    :label="label"
    :required="required"
    :ui="fieldUi"
  >
    <template
      v-if="info"
      #label
    >
      <span class="inline-flex items-center gap-1">
        <span>
          {{ label }}<span
            v-if="required"
            class="ms-0.5 text-error"
            aria-hidden="true"
          >*</span>
        </span>
        <!-- The label is a <label for>: stop the tap from also focusing the input. -->
        <span
          class="flex"
          @click.prevent
        >
          <UPopover :content="{ side: 'top' }">
            <UButton
              icon="i-lucide-info"
              size="md"
              color="neutral"
              variant="link"
              class="relative -my-1 p-1 text-muted before:absolute before:-inset-2 hover:text-default"
              :aria-label="`About ${label ?? 'this field'}`"
            />
            <template #content>
              <p class="max-w-64 p-3 text-sm">
                {{ info }}
              </p>
            </template>
          </UPopover>
        </span>
      </span>
    </template>
    <template #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </UFormField>
</template>
