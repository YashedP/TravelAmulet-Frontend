import type { ApiAdvisoryStatus, ApiPlace } from '@/lib/api/travel-types'
import { advisoryLabel, formatDay } from '@/lib/travel/format'

/** Why there is no advisory. None of these means that a place is safe. */
const missing: Record<Exclude<ApiAdvisoryStatus, 'ok'>, string> = {
  domestic: 'No US advisory: this is in the United States',
  no_country: 'No US advisory: they are written for one country at a time',
  none_found: 'No US advisory found, which does not mean that it is safe',
  unavailable: 'The US advisory could not be read just now',
}

/** One link for the levels that say "go, with care"; the rest in full. */
export function AdvisoryShort({ place }: { place: ApiPlace }) {
  const { advisory } = place
  if (!advisory || advisory.level > 2) return <AdvisoryText place={place} />
  return <a href={advisory.url}>US advisory: level {advisory.level}</a>
}

/**
 * Below a place's name: in full, and on a phone the level with its date.
 * The levels that say "think again", and an old reading, are in full everywhere.
 */
export function AdvisoryLine({ place }: { place: ApiPlace }) {
  const { advisory } = place
  const full = (
    <>
      <AdvisoryText place={place} />.
    </>
  )
  if (!advisory || advisory.level > 2 || advisory.stale)
    return <p className="ta-advisory">{full}</p>
  return (
    <>
      <p className="ta-advisory ta-not-phone">{full}</p>
      <p className="ta-advisory ta-phone">
        <AdvisoryShort place={place} />, {formatDay(advisory.issued_at)}
      </p>
    </>
  )
}

/** The State Department's advisory in full, or why there is none. */
export function AdvisoryText({ place }: { place: ApiPlace }) {
  const { advisory, advisory_status: status } = place
  if (!advisory) return <>{missing[status === 'ok' ? 'unavailable' : status]}</>
  return (
    <>
      US State Department <a href={advisory.url}>{advisoryLabel(advisory)}</a>
      {advisory.reason && `, for ${advisory.reason}`}, issued{' '}
      {formatDay(advisory.issued_at)}
      {advisory.stale && `, last checked ${formatDay(advisory.checked_at)}`}
    </>
  )
}
