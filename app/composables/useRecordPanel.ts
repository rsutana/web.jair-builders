/**
 * The slide panel of a list. A list sends only what its table shows, so a click opens the panel at once with
 * `row` for the title and asks for the whole record; `record` is `null` until it arrives: show `<UiPanelSkeleton>`.
 * `row` is `null` in a panel that adds something (`openNew()`).
 */
export function useRecordPanel<Row extends { id: number }, T extends Row>(pathOf: (id: number) => string) {
  const api = useApi()
  const { run } = useAction()
  const row = shallowRef<Row | null>(null)
  const record = shallowRef<T | null>(null)
  const isOpen = ref(false)
  /** Counts what was asked for: an answer that something newer overtook is dropped. */
  let latest = 0

  function show(next: Row | null, full: T | null) {
    latest++
    row.value = next
    record.value = full
    isOpen.value = true
  }

  /** Again from the server, with what is on screen left there meanwhile. */
  async function reload(): Promise<void> {
    if (!row.value) return
    const { id } = row.value
    const asked = ++latest
    const loaded = await run(() => api.get<T>(pathOf(id)))
    if (asked !== latest) return

    if (loaded) {
      row.value = loaded
      record.value = loaded
    } else if (!record.value) {
      isOpen.value = false
    }
  }

  function open(next: Row): Promise<void> {
    show(next, null)

    return reload()
  }

  // The content stays while the panel slides away, but nothing is waited for any more.
  watch(isOpen, (value) => {
    if (!value) latest++
  }, { flush: 'sync' })

  return {
    row,
    record,
    isOpen,
    open,
    reload,
    openNew: () => show(null, null),
    /** Shows a record that is already complete: just saved or just created. */
    set: (full: T) => show(full, full),
    close: () => {
      isOpen.value = false
    }
  }
}
