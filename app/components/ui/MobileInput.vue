<script setup lang="ts">
/**
 * Philippine mobile number, spaced while typing: "0917 800 1122". `v-model` is the text as shown; the API
 * removes the spaces. "+63 917…" becomes "0917…". A saved value stays as it is until someone edits it.
 * Every other UInput prop is passed through.
 */
const model = defineModel<string>({ default: '' })

function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  const isDeletingForward = (event as InputEvent).inputType === 'deleteContentForward'
  const { text, cursor } = typeMobile(input.value, input.selectionStart ?? input.value.length, model.value, isDeletingForward)

  // Set here too: Vue leaves the box alone when the value stays the same, such as after a letter.
  input.value = text
  if (input === document.activeElement) input.setSelectionRange(cursor, cursor)
  model.value = text
}
</script>

<template>
  <UInput
    :model-value="model"
    type="tel"
    placeholder="0917 800 1122"
    @input="onInput"
  />
</template>
