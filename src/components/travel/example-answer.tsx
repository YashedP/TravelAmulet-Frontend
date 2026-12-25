'use client'

import Link from 'next/link'
import { useState } from 'react'

import type { Example } from '@/lib/travel/example'
import { formatDay } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { ClimateSource, PlaceClimate } from './climate'
import { Quote, Whereabouts } from './matches'
import { MonthScope } from './months'

/**
 * A finished answer to a real question, so that a visitor sees what asking
 * gives before asking. Its places look as they do on the answer's own page.
 */
export function ExampleAnswer({
  example,
  start,
}: {
  example: Example
  /** The month to show when the question names none. */
  start: number
}) {
  const [month, setMonth] = useState(example.month ?? start)
  const credit = example.places.find(({ place }) => place.climate)?.place
    .climate
  return (
    <section className="ta-real" aria-labelledby="ta-real">
      <h2 className="ta-h" id="ta-real">
        A real answer
      </h2>
      <p className="ta-real-question">“{example.question}”</p>
      {example.lead && <p className="ta-lead">{example.lead}</p>}
      <MonthScope month={month}>
        <ol>
          {example.places.map(({ rank, place, quote, claims }) => (
            <li key={place.id}>
              <div>
                <h3>
                  {rank}{' '}
                  <Link
                    prefetch={false}
                    href={travelPaths.place(place.id, {
                      answer: example.id,
                      month: month + 1,
                    })}
                  >
                    {place.name}
                  </Link>
                </h3>
                <Whereabouts place={place} />
              </div>
              <div>
                {quote && <Quote>{quote}</Quote>}
                {claims.map(({ kind, text }) => (
                  <p key={text}>
                    {kind === 'caution' && <b>Careful: </b>}
                    {text}
                  </p>
                ))}
                {place.climate && (
                  <PlaceClimate
                    place={place}
                    month={month}
                    setMonth={setMonth}
                  />
                )}
              </div>
            </li>
          ))}
        </ol>
      </MonthScope>
      <p className="ta-real-foot">
        <Link prefetch={false} href={travelPaths.answer(example.id)}>
          {example.count === 1
            ? 'See this answer'
            : `See all ${example.count} places`}
        </Link>
        <span>Asked on {formatDay(example.askedAt)}</span>
      </p>
      {credit && <ClimateSource climate={credit} />}
    </section>
  )
}
