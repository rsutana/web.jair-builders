import type { Ref } from 'vue'

/**
 * Add, edit and delete for a small admin table (product categories, brands, lists): which record is being
 * edited or removed, the form, and the calls with their toasts. The page keeps the table and fields.
 *
 * `path` takes POST, and PATCH/DELETE on `path/:id`. `toForm` fills the form, with `null` for a new
 * record; empty fields are sent as `null`. `reload` refetches the list after every change.
 * `keyOf` is for records without an `id`; `toBody` leaves out fields the API won't take.
 */
export function useRecordEditor<T extends { name: string }, F extends object>(options: {
  path: string
  toForm: (record: T | null) => F
  reload: () => Promise<unknown>
  keyOf?: (record: T) => string | number
  toBody?: (form: F, record: T | null) => object
}) {
  const { keyOf = record => (record as T & { id: number }).id, toBody = form => form } = options
  const api = useApi()
  const toast = useToast()
  const editing = ref(null) as Ref<T | 'new' | null>
  const removing = ref(null) as Ref<T | null>
  const form = reactive(options.toForm(null)) as F
  const { busy: loading, error: loadError, run: runLoad } = useAction()
  const { busy: saving, error, run: runSave } = useAction()
  const { busy: deleting, run: runRemove } = useAction()

  async function refresh(): Promise<void> {
    await runLoad(options.reload)
  }

  function edit(record: T | null): void {
    error.value = null
    Object.assign(form, options.toForm(record))
    editing.value = record ?? 'new'
  }

  async function save(): Promise<void> {
    const record = editing.value
    if (!record) return
    const body = Object.fromEntries(Object.entries(toBody(form, record === 'new' ? null : record)).map(([key, value]) => [key, value ?? null]))
    const saved = await runSave(() => record === 'new' ? api.post<T>(options.path, body) : api.patch<T>(`${options.path}/${keyOf(record)}`, body))
    if (saved) {
      toast.add({ title: `${saved.name} ${record === 'new' ? 'added' : 'saved'}`, color: 'success', icon: 'i-lucide-check' })
      editing.value = null
      await refresh()
    }
  }

  async function remove(): Promise<void> {
    const record = removing.value
    if (!record) return
    await runRemove(async () => {
      await api.del(`${options.path}/${keyOf(record)}`)
      toast.add({ title: `${record.name} deleted`, color: 'neutral' })
      removing.value = null
    })
    await refresh()
  }

  return {
    form, editing, removing, loading, saving, deleting, error, loadError, refresh, edit, save, remove,
    editorOpen: useOpenWhile(editing),
    removeOpen: useOpenWhile(removing)
  }
}
