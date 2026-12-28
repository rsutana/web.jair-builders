<script setup lang="ts">
/** Text with the searched letters marked (`matchParts()`). `isClose`: the search only found close spellings. */
const props = defineProps<{ text: string, term: string, isClose?: boolean, isBarcode?: boolean }>()

const parts = computed(() => matchParts(props.text, props.term, { isClose: props.isClose, isBarcode: props.isBarcode }))
</script>

<template>
  <template
    v-for="(part, index) in parts"
    :key="index"
  >
    <mark
      v-if="part.isMatch"
      class="rounded-xs bg-primary-200 font-bold text-inherit"
    >{{ part.text }}</mark>
    <template v-else>
      {{ part.text }}
    </template>
  </template>
</template>
