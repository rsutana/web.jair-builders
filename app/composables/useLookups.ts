import type { LookupName, LookupRow, Lookups } from '~/types/api'
import type { ChipOption } from '~/components/ui/ChipGroup.vue'

type RowOf<N extends LookupName> = Lookups[N]['rows'][number]

/**
 * The lookup tables (units, payment methods, reasons, statuses …) from GET /lookups,
 * fetched once per session. Pickers use `options()` (active rows in order); displays use `label()`.
 */
export function useLookups() {
  const lookups = useState<Lookups | null>('lookups', () => null)
  let pending: Promise<Lookups> | null = null

  async function load(force = false): Promise<Lookups> {
    if (lookups.value && !force) {
      return lookups.value
    }
    pending ??= useApi().get<Lookups>('/lookups').finally(() => {
      pending = null
    })
    lookups.value = await pending

    return lookups.value
  }

  function rows<N extends LookupName>(name: N): RowOf<N>[] {
    return (lookups.value?.[name].rows ?? []) as RowOf<N>[]
  }

  function options<N extends LookupName>(name: N, filter?: (row: RowOf<N>) => boolean): RowOf<N>[] {
    return rows(name).filter(row => row.is_active && (!filter || filter(row)))
  }

  function find<N extends LookupName>(name: N, code: string | null | undefined): RowOf<N> | undefined {
    return rows(name).find((row: LookupRow) => row.code === code)
  }

  function label(name: LookupName, code: string | null | undefined): string {
    return find(name, code)?.name ?? code ?? ''
  }

  /** Active rows as `<UiChipGroup look="tile">` options: name, description as the sub-line, icon and tone. */
  function tiles<N extends LookupName>(name: N, filter?: (row: RowOf<N>) => boolean): ChipOption<string>[] {
    return options(name, filter).map(row => toTile(row))
  }

  return { lookups, load, rows, options, find, label, tiles }
}

/** One lookup row (or role) as a choice tile. */
export function toTile(row: Pick<LookupRow, 'code' | 'name' | 'description' | 'icon' | 'tone'>): ChipOption<string> {
  return { value: row.code, label: row.name, sub: row.description ?? undefined, icon: row.icon ?? undefined, tone: row.tone ?? undefined }
}
