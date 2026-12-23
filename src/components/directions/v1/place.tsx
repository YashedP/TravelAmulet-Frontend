'use client'

import Link from 'next/link'
import { useEffect, useRef, type ReactNode } from 'react'

import { getPassage, type Answer, type Place } from '@/fixtures/travel'
import {
  advisoryLine,
  fahrenheit,
  formatDay,
  monthNames,
  splitQuote,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { V1Shell } from './shell'

/** Draws its marker once, when the words first come into view. */
function DrawnMark({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const mark = ref.current
    if (!mark) return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        mark.classList.add('v1-draw')
        seen.disconnect()
      },
      { threshold: 0.4 },
    )
    seen.observe(mark)
    return () => seen.disconnect()
  }, [])
  return (
    <mark className="v1-mark" ref={ref}>
      {children}
    </mark>
  )
}

export function V1Place({ place, answer }: { place: Place; answer: Answer }) {
  const entry = answer.places.find((item) => item.place === place.slug)
  const quotes = new Map(
    [...(entry?.claims ?? []), ...(entry?.caution ? [entry.caution] : [])].map(
      (claim) => [claim.cite.passage, claim.cite.quote],
    ),
  )
  return (
    <V1Shell>
      <div className="v1-placepage">
        <div>
          <h1 className="v1-title">{place.name}</h1>
          <p>
            {place.region}, {place.country}
          </p>
          <h2 className="v1-h">US advisory</h2>
          <p>
            <a href={place.advisory.url}>{advisoryLine(place)}</a>
            {place.advisory.reason && `, for ${place.advisory.reason}`}. Issued{' '}
            {formatDay(place.advisory.updatedAt)}.
          </p>
          <h2 className="v1-h">Weather by month</h2>
          <table className="v1-months">
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Day °F</th>
                <th scope="col">Night °F</th>
                <th scope="col">Wet days</th>
              </tr>
            </thead>
            <tbody>
              {place.weather.map((weather, month) => (
                <tr
                  key={monthNames[month]}
                  data-asked={month === answer.month || undefined}
                >
                  <th scope="row">{monthNames[month]}</th>
                  <td>{fahrenheit(weather.highC)}</td>
                  <td>{fahrenheit(weather.lowC)}</td>
                  <td>{weather.wetDays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section className="v1-reading" aria-labelledby="v1-says">
          <div>
            <h2 className="v1-title" id="v1-says">
              What the guide says
            </h2>
            <p className="v1-fine">
              Marked words support the answer to{' '}
              <Link href={travelPaths.answer('1', answer.id)}>
                {answer.question}
              </Link>
              .
            </p>
          </div>
          {place.passages.map((id) => {
            const passage = getPassage(id)
            const { before, quote, after } = splitQuote(
              passage.text,
              quotes.get(id) ?? '',
            )
            return (
              <article key={id}>
                <h3>{passage.section}</h3>
                <p>
                  {before}
                  {quote && <DrawnMark>{quote}</DrawnMark>}
                  {after}
                </p>
              </article>
            )
          })}
          <p className="v1-fine">
            <a href={place.articleUrl}>
              Read all of {place.name} on Wikivoyage
            </a>
            . Edited {formatDay(place.revisedAt)}.
          </p>
        </section>
      </div>
    </V1Shell>
  )
}
