'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'

import type { ApiFeaturedPlace } from '@/lib/api/travel-types'
import { monthNames } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { ClimateSource } from './climate'
import { MonthHeader, MonthScope, YearStrip } from './months'
import { useGlide } from './order'

/** How many places a phone shows before the rest is asked for. */
const few = 6

const byWarmth =
  (month: number) => (a: ApiFeaturedPlace, b: ApiFeaturedPlace) =>
    b.climate.months[month]!.high_c - a.climate.months[month]!.high_c ||
    a.name.localeCompare(b.name)

/** From the warmest place to the coldest in even steps. */
function spread(places: readonly ApiFeaturedPlace[], month: number) {
  const ranked = places.toSorted(byWarmth(month))
  const step = Math.max(1, (ranked.length - 1) / (few - 1))
  return new Set(
    Array.from({ length: few }, (_, at) => ranked[Math.round(at * step)]?.id),
  )
}

/**
 * One table of a year in many places, warmest first for the chosen month.
 * Choosing another month slides the frame across the year and the rows to
 * their new order, both in the same time.
 */
export function Warmest({
  places,
  start,
}: {
  places: readonly ApiFeaturedPlace[]
  start: number
}) {
  const [month, setMonth] = useState(start)
  const [all, setAll] = useState(false)
  const list = useRef<HTMLOListElement>(null)
  const first = spread(places, start)
  const measure = useGlide(list, String(month))
  const choose = (next: number) => {
    measure()
    setMonth(next)
  }

  return (
    <section className="ta-year" aria-labelledby="ta-year">
      <div className="ta-year-head">
        <h2 className="ta-h" id="ta-year">
          Warmest first in {monthNames[month]}
        </h2>
        <p>Usual daytime high, °F</p>
      </div>
      <MonthScope month={month} className="ta-heat">
        <MonthHeader month={month} setMonth={choose} />
        <ol ref={list} data-few={all ? undefined : 'true'}>
          {places.toSorted(byWarmth(month)).map((place) => (
            <li
              key={place.id}
              data-place={place.id}
              data-more={first.has(place.id) ? undefined : 'true'}
            >
              <Link prefetch={false} href={travelPaths.place(place.id)}>
                {place.name}
              </Link>
              <YearStrip climate={place.climate} setMonth={choose} bare />
            </li>
          ))}
        </ol>
        {/* one frame down the whole column, where the rows stand close */}
        <div className="ta-heat-column" aria-hidden="true">
          <div className="ta-frame" />
        </div>
      </MonthScope>
      {places.length > few && (
        <button
          type="button"
          className="ta-back ta-year-more"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? 'Show fewer places' : `Show all ${places.length} places`}
        </button>
      )}
      {places[0] && <ClimateSource climate={places[0].climate} />}
    </section>
  )
}
