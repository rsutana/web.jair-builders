<script setup lang="ts">
/**
 * PIN in one hidden box per digit. `v-model` is the text typed so far ("0415"). `can-show` adds the eye
 * button; leave it out where someone else is watching the screen.
 * Emptied from outside, as after a wrong PIN, the cursor goes back to the first box.
 */
withDefaults(defineProps<{
  length: number
  /** Names the boxes for screen readers. */
  label?: string
  canShow?: boolean
  disabled?: boolean
  /** `md` is as tall as the fields, `lg` as the sign-in page's, `sm` smaller on phones. */
  size?: 'sm' | 'md' | 'lg'
}>(), { label: 'PIN', size: 'md' })
const pin = defineModel<string>({ default: '' })

const BOX_SIZES = { sm: 'max-sm:size-10', md: '', lg: 'size-14 text-xl' }

const isShown = ref(false)
const input = useTemplateRef('input')
const digits = shallowRef<(number | undefined)[]>(split(pin.value))

function split(text: string): number[] {
  return Array.from(text, Number)
}

/** A digit deleted in the middle leaves a gap, so the boxes keep their own list. */
function update(value: (number | undefined)[]) {
  digits.value = value
  pin.value = value.join('')
}

watch(pin, async (text) => {
  if (text === digits.value.join('')) return
  digits.value = split(text)
  const boxes = input.value?.inputsRef.map(box => box.$el as HTMLElement) ?? []
  if (!text && boxes.some(box => box === document.activeElement)) {
    await nextTick()
    boxes[0]?.focus()
  }
})
</script>

<template>
  <div class="flex max-w-full gap-2">
    <UPinInput
      ref="input"
      :model-value="digits"
      type="number"
      :length="length"
      :mask="!isShown"
      :disabled="disabled"
      role="group"
      :aria-label="label"
      :ui="{ base: BOX_SIZES[size] }"
      @update:model-value="update"
    />
    <UButton
      v-if="canShow"
      :icon="isShown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
      :aria-label="`${isShown ? 'Hide' : 'Show'} ${label}`"
      color="neutral"
      variant="outline"
      class="shrink-0"
      :class="size === 'lg' ? 'size-14' : 'size-12'"
      @click="isShown = !isShown"
    />
  </div>
</template>
