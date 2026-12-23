'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'

import { getPlace, placeSlugs } from '@/fixtures/travel'
import { monthNames, monthWeather } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { MonthScope, MonthStepper, YearStrip } from './months'

const places = placeSlugs.map(getPlace)

/**
 * Every sample place, warmest first for the chosen month. Choosing another
 * month slides the frames across the year and the rows to their new order.
 */
export function V3Warmest({ start }: { start: number }) {
  const [month, setMonth] = useState(start)
  const list = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  const ranked = [...places].sort(
    (a, b) =>
      monthWeather(b, month).highC - monthWeather(a, month).highC ||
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
    <section className="v3-year" aria-labelledby="v3-year">
      <div className="v3-year-head">
        <h2 className="v3-h" id="v3-year">
          Warmest first in {monthNames[month]}
        </h2>
        <MonthStepper month={month} setMonth={setMonth} />
      </div>
      <p>Usual daytime high, °F. Press or drag to another month.</p>
      <MonthScope month={month}>
        <ol ref={list}>
          {ranked.map((place) => (
            <li key={place.slug} data-place={place.slug}>
              <Link href={travelPaths.place('3', place.slug)}>
                {place.name}
              </Link>
              <YearStrip place={place} month={month} setMonth={setMonth} />
            </li>
          ))}
        </ol>
      </MonthScope>
    </section>
  )
}
