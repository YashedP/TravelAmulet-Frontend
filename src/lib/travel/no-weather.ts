import type { ApiPlace } from '@/lib/api/travel-types'

type Missing = Pick<
  ApiPlace,
  'climate_status' | 'climate_reason' | 'climate_retry_at'
>

export type NoWeather = {
  /** `unknown` when the API gave no reason, or one that is over. */
  reason: 'queued' | 'daily_limit' | 'failed' | 'unknown'
  /** When the source's allowance starts again. Never in the past. */
  resets?: string
}

/**
 * Why a place has no weather. A kept answer and a saved trip hold what was
 * true when they were written, so a limit counts only until it is over.
 */
export function whyNoWeather(
  { climate_reason: reason, climate_retry_at: resets }: Missing,
  now = Date.now(),
): NoWeather {
  if (!reason) return { reason: 'unknown' }
  if (reason === 'daily_limit') {
    if (!resets) return { reason }
    return Date.parse(resets) > now ? { reason, resets } : { reason: 'unknown' }
  }
  // a reason that this version does not know promises nothing either
  return { reason: reason === 'queued' ? 'queued' : 'failed' }
}

/** One reason for a whole list. The limit is the source's, so it counts for all. */
export function whyNoneHasWeather(
  places: readonly Missing[],
  now = Date.now(),
): NoWeather {
  const whys = places
    .filter(({ climate_status: status }) => status === 'unavailable')
    .map((place) => whyNoWeather(place, now))
  const [first] = whys
  return (
    whys.find(({ reason }) => reason === 'daily_limit') ??
    (first && whys.every(({ reason }) => reason === first.reason)
      ? first
      : { reason: 'unknown' })
  )
}
