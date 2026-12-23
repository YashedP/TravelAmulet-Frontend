'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'

import type { ApiFeaturedPlace } from '@/lib/api/travel-types'
import { monthNames } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { ClimateSource } from './climate'
import { MonthScope, MonthStepper, YearStrip } from './months'

/**
 * A spread of places, warmest first for the chosen month. Choosing another
 * month slides the frames across the year and the rows to their new order.
 */
export function Warmest({
  places,
  start,
}: {
  places: readonly ApiFeaturedPlace[]
  start: number
}) {
  const [month, setMonth] = useState(start)
  const list = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  const ranked = [...places].sort(
    (a, b) =>
      b.climate.months[month]!.high_c - a.climate.months[month]!.high_c ||
      a.name.localeCompare(b.name),
  )

  useLayoutEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const row of list.current?.children ?? []) {
      if (!(row instanceof HTMLElement)) continue
      const slug = row.dataset.place ?? ''
      // offsetTop ignores a move still playing, so a quick second choice
      // starts from the order before it
      const before = tops.current.get(slug)
      const now = row.offsetTop
      tops.current.set(slug, now)
      if (still || before === undefined || before === now) continue
      row.animate(
        [
          { transform: `translateY(${before - now}px)` },
          { transform: 'translateY(0)' },
        ],
        { duration: 520, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
      )
    }
  }, [month])

  return (
    <section className="ta-year" aria-labelledby="ta-year">
      <div className="ta-year-head">
        <h2 className="ta-h" id="ta-year">
          Warmest first in {monthNames[month]}
        </h2>
        <MonthStepper month={month} setMonth={setMonth} />
      </div>
      <p>Usual daytime high, °F. Press or drag to another month.</p>
      <MonthScope month={month}>
        <ol ref={list}>
          {ranked.map((place) => (
            <li key={place.id} data-place={place.id}>
              <Link prefetch={false} href={travelPaths.place(place.id)}>
                {place.name}
              </Link>
              <YearStrip
                climate={place.climate}
                month={month}
                setMonth={setMonth}
              />
            </li>
          ))}
        </ol>
      </MonthScope>
      {places[0] && <ClimateSource climate={places[0].climate} />}
    </section>
  )
}
