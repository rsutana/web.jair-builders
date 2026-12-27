const REFRESH_EVERY = 45_000
const USABLE_FOR = 90_000

/**
 * Keeps a recent position at hand while the page is on screen, so a tap needn't wait for the GPS.
 * `locate()` gives the one at hand, at most 90 seconds old, or a new one. Nothing is sent from here, and
 * nobody is asked for permission before their first tap.
 */
export function useFreshLocation() {
  let last: { position: GeolocationPosition, at: number } | null = null
  let pending: Promise<GeolocationPosition> | null = null

  function search(): Promise<GeolocationPosition> {
    pending ??= currentPosition().then((position) => {
      last = { position, at: Date.now() }

      return position
    }).finally(() => {
      pending = null
    })

    return pending
  }

  async function locate(): Promise<GeolocationPosition> {
    return last && Date.now() - last.at < USABLE_FOR ? last.position : search()
  }

  /** A failure stays silent: the tap tries again and says what is wrong. */
  async function keepFresh() {
    if (document.visibilityState === 'visible' && await isLocationAllowed()) await search().catch(() => {})
  }

  onMounted(keepFresh)
  useIntervalFn(keepFresh, REFRESH_EVERY)
  useEventListener(document, 'visibilitychange', keepFresh)

  return { locate }
}

/** False too where the browser can't tell without asking the person. */
async function isLocationAllowed(): Promise<boolean> {
  const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null)

  return permission?.state === 'granted'
}
