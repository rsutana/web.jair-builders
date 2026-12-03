import type { StoreSettings } from '~/types/api'

/** Business details and counter rules (GET /store), fetched once per session. */
export function useStoreSettings() {
  const settings = useState<StoreSettings | null>('store-settings', () => null)

  async function load(force = false): Promise<StoreSettings> {
    if (!settings.value || force) {
      settings.value = await useApi().get<StoreSettings>('/store')
    }

    return settings.value
  }

  return { settings, load }
}
