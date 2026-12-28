import type { TimeClockStatus, TimePunchType } from '~/types/api'
import { ApiError } from '~/utils/api-error'

const LOCATION_TIMEOUT = 20_000

/** Client hints, so far only in Chromium browsers (most Android phones). */
interface UserAgentData {
  platform: string
  getHighEntropyValues: (hints: string[]) => Promise<{ model?: string }>
}

/**
 * The employee's own time clock: current status and `punch()`, which sends the phone's location and
 * device with every tap. The server refuses a tap without a location; `locate` finds it, a page with
 * buttons passes the one of `useFreshLocation()` so taps are quick.
 */
export function useTimeClock(locate: () => Promise<GeolocationPosition> = currentPosition) {
  const api = useApi()
  const { data: status, refresh, error: loadError } = useAsyncData('time-clock', () => api.get<TimeClockStatus>('/time-clock'))

  // Going from Dashboard to Time Clock keeps the answer of the page before, without asking again.
  if (status.value) refresh()

  // A phone left open overnight must not offer yesterday's buttons.
  const visibility = useDocumentVisibility()
  watch(visibility, (now) => {
    if (now === 'visible') refresh()
  })

  /** `storeId`: where they work, for a time in by someone with several stores. */
  async function punch(type: TimePunchType, storeId?: number): Promise<TimeClockStatus> {
    const { coords } = await locate()
    try {
      status.value = await api.post<TimeClockStatus>('/time-clock/punches', {
        type,
        ...(storeId ? { store_id: storeId } : {}),
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy_m: coords.accuracy,
        ...(await deviceDetails()),
        device_time: new Date().toISOString()
      })
    } catch (error) {
      // Refused, e.g. already tapped on another phone: show the buttons that fit now.
      refresh()
      throw error
    }

    return status.value
  }

  return { status, refresh, loadError, punch }
}

/** One fresh position, or an ApiError that says how to fix it. */
export function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    const fail = (message: string) => reject(new ApiError(message, 422))

    if (!window.isSecureContext || !navigator.geolocation) {
      return fail('This page can’t read the location here. Open it with an https:// address.')
    }

    navigator.geolocation.getCurrentPosition(resolve, (error) => {
      if (error.code === error.PERMISSION_DENIED) {
        return fail('Location is blocked. Allow it for this site in the browser settings, then tap again.')
      }
      fail('Your location was not found. Turn on location (GPS) on the phone, go near a window and tap again.')
    }, { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT, maximumAge: 0 })
  })
}

/** Which phone it is. The id is random and stays in this browser, so two people using one phone can be noticed. */
export async function deviceDetails(): Promise<{ device_id: string, device_model: string | null, platform: string | null }> {
  const id = useLocalStorage('time-clock-device', '')
  id.value ||= crypto.randomUUID()

  const hints = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData
  const model = await hints?.getHighEntropyValues(['model']).then(values => values.model || null).catch(() => null)
  const apple = navigator.userAgent.match(/iPhone|iPad/)?.[0]

  return { device_id: id.value, device_model: model ?? apple ?? null, platform: hints?.platform || (apple ? 'iOS' : null) }
}
