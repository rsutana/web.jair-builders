import type { Ref } from 'vue'

/**
 * `v-model:open` for a modal/slideover that shows while `source` holds a value
 * (the selected record, a pending action…). Closing it clears `source`.
 */
export function useOpenWhile(source: Ref<unknown>) {
  return computed<boolean>({
    get: () => source.value !== null && source.value !== undefined,
    set: (value) => {
      if (!value) {
        source.value = null
      }
    }
  })
}
