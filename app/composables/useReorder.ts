import Sortable from 'sortablejs'
import type { Ref } from 'vue'

/**
 * A list whose rows are put in order by dragging, by finger or mouse, or with the arrow keys on the
 * handle. The new order shows at once and is saved right away; when saving fails the old one returns.
 *
 * Render `items` with a `:key` as the only children of `container`, each with a `[data-drag-handle]`
 * button that has `@keydown="onHandleKey($event, index)"`.
 */
export function useReorder<T>(options: {
  container: Readonly<Ref<HTMLElement | null>>
  rows: () => T[]
  keyOf: (row: T) => string
  /** Saves the keys of the whole list, first to last. */
  save: (keys: string[]) => Promise<unknown>
  reload: () => unknown
}) {
  const items = shallowRef<T[]>([...options.rows()])
  const { busy, run } = useAction()
  const keys = () => items.value.map(options.keyOf)

  // A reload that arrives while a newer order is being saved is already out of date.
  watch(options.rows, (rows) => {
    if (!busy.value) {
      items.value = [...rows]
    }
  })

  async function move(from: number, to: number): Promise<void> {
    if (from === to || to < 0 || to >= items.value.length) return
    const next = [...items.value]
    next.splice(to, 0, ...next.splice(from, 1))
    items.value = next
    // The save already running picks this order up when it is done, so saves never overtake each other.
    if (busy.value) return

    let sent: string[]
    let isSaved: boolean
    do {
      sent = keys()
      isSaved = await run(async () => {
        await options.save(sent)

        return true
      }) ?? false
    } while (isSaved && sent.join('\n') !== keys().join('\n'))

    if (!isSaved) {
      items.value = [...options.rows()]
    }
    options.reload()
  }

  async function onHandleKey(event: KeyboardEvent, index: number): Promise<void> {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    const handle = event.currentTarget as HTMLElement
    const moving = move(index, index + step)
    await nextTick()
    // Moving the row in the page drops the focus.
    handle.focus()
    await moving
  }

  let sortable: Sortable | null = null
  let nextSibling: Node | null = null

  watch(options.container, (element) => {
    sortable?.destroy()
    sortable = element && Sortable.create(element, {
      handle: '[data-drag-handle]',
      animation: 150,
      // Its own dragging instead of the browser's, so touch and mouse behave the same.
      forceFallback: true,
      fallbackTolerance: 4,
      ghostClass: 'opacity-40',
      onChoose: ({ item }) => {
        nextSibling = item.nextSibling
      },
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
        // Vue moves the row: put the element back where Vue left it first.
        from.insertBefore(item, nextSibling)
        move(oldIndex, newIndex)
      }
    })
  }, { immediate: true, flush: 'post' })

  onScopeDispose(() => sortable?.destroy())

  return { items, busy, move, onHandleKey }
}
