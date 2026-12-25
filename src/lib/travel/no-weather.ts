import type { ApiPlace } from '@/lib/api/travel-types'

export type NoWeather = {
  /** `unknown` when the API gave none, or one that is over. */
  reason: 'queued' | 'daily_limit' | 'failed' | 'unknown'
  /** When the source's allowance starts again. */
  resets?: string
}

/**
 * A kept answer and a saved trip hold what was true when they were written, so
 * a limit that is over is no reason any more. This is decided once, where the
 * reply is read: the server's page and the browser's have to say the same.
 */
export function withoutPastLimit<
  T extends Pick<ApiPlace, 'climate_reason' | 'climate_retry_at'>,
>(place: T, now = Date.now()): T {
  const { climate_reason: reason, climate_retry_at: resets } = place
  return reason === 'daily_limit' && resets && !(Date.parse(resets) > now)
    ? { ...place, climate_reason: null, climate_retry_at: null }
    : place
}

/** The same for every place of an answer. */
export function withoutPastLimits<T extends { places: { place: ApiPlace }[] }>(
  answer: T,
  now = Date.now(),
): T {
  return {
    ...answer,
    places: answer.places.map((entry) => ({
      ...entry,
      place: withoutPastLimit(entry.place, now),
    })),
  }
}

export function whyNoWeather({
  climate_reason: reason,
  climate_retry_at: resets,
}: Pick<ApiPlace, 'climate_reason' | 'climate_retry_at'>): NoWeather {
  if (!reason) return { reason: 'unknown' }
  if (reason === 'daily_limit') return resets ? { reason, resets } : { reason }
  // a reason that this version does not know promises nothing either
  return { reason: reason === 'queued' ? 'queued' : 'failed' }
}

/** One reason for a whole list. The limit is the source's, so it counts for all. */
export function whyNoneHasWeather(
  places: readonly Pick<
    ApiPlace,
    'climate_status' | 'climate_reason' | 'climate_retry_at'
  >[],
): NoWeather {
  const whys = places
    .filter(({ climate_status: status }) => status === 'unavailable')
    .map(whyNoWeather)
  const [first] = whys
  return (
    whys.find(({ reason }) => reason === 'daily_limit') ??
    (first && whys.every(({ reason }) => reason === first.reason)
      ? first
      : { reason: 'unknown' })
  )
}
