<script setup lang="ts">
import type { KeypadKey } from '~/utils/keypad'
import { pressKey } from '~/utils/keypad'

const props = withDefaults(defineProps<{
  maxLength?: number
  allowDecimal?: boolean
  decimals?: number
  /** Bottom-right extra key: '00' for counts, '±' to flip add/remove, or none. */
  extra?: '00' | '±' | null
  disabled?: boolean
}>(), { maxLength: 9, allowDecimal: false, decimals: 3, extra: null, disabled: false })

const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ sign: [] }>()

const keys = computed<string[]>(() => ['1', '2', '3', '4', '5', '6', '7', '8', '9', props.allowDecimal ? '.' : 'C', '0', '⌫', ...(props.extra ? [props.extra, ...(props.allowDecimal ? ['C'] : [])] : props.allowDecimal ? ['C'] : [])])

function label(key: string): string {
  return key === '⌫' ? 'Delete' : key === 'C' ? 'Clear' : key === '±' ? 'Switch add or remove' : key
}

function press(key: string) {
  if (key === '±') {
    emit('sign')

    return
  }
  model.value = pressKey(model.value, key as KeypadKey, { maxLength: props.maxLength, allowDecimal: props.allowDecimal, decimals: props.decimals })
}
</script>

<template>
  <div class="grid grid-cols-3 gap-2">
    <UButton
      v-for="key in keys"
      :key="key"
      :aria-label="label(key)"
      :disabled="disabled"
      color="neutral"
      variant="outline"
      class="h-12 justify-center bg-default font-display text-2xl font-bold sm:h-16"
      @click="press(key)"
    >
      <UIcon
        v-if="key === '⌫'"
        name="i-lucide-delete"
        class="size-7"
      />
      <span v-else>{{ key }}</span>
    </UButton>
  </div>
</template>
