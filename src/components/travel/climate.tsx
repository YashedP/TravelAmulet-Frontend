import type { ApiClimate, ApiPlace } from '@/lib/api/travel-types'
import { climateLine, climateSpot, monthLabel } from '@/lib/travel/format'

import { YearStrip, type MonthControl } from './months'

/** The credit the weather's licence asks for, wherever its numbers stand. */
export function ClimateSource({ climate }: { climate: ApiClimate }) {
  return (
    <p className="ta-credit">
      Weather by <a href={climate.source_url}>{climate.source}</a>, averages for{' '}
      {climate.first_year} to {climate.last_year},{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
    </p>
  )
}

export function climateMissing({ climate_status }: ApiPlace) {
  return climate_status === 'no_location'
    ? 'No climate: this area is too large for one set of numbers.'
    : 'No weather for this place yet.'
}

/** One place's year, and the chosen month in words. */
export function PlaceClimate({
  place,
  ...control
}: MonthControl & { place: ApiPlace }) {
  const { climate } = place
  const spot = climateSpot(place)
  if (!climate) return <p className="ta-under">{climateMissing(place)}</p>
  return (
    <>
      <YearStrip climate={climate} setMonth={control.setMonth} />
      <p className="ta-under">
        <b>
          {monthLabel(control.month)}
          {spot && ` at ${spot}`}:
        </b>{' '}
        {climateLine(climate, control.month)}
      </p>
    </>
  )
}
