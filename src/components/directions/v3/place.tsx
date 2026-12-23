'use client'

import Link from 'next/link'
import { useState } from 'react'

import { getPassage, type Answer, type Place } from '@/fixtures/travel'
import {
  advisoryLine,
  fahrenheit,
  formatDay,
  monthNames,
  splitQuote,
  weatherLine,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { heat } from './heat'
import { MonthScope, MonthStepper, MonthTrack } from './months'
import { V3Shell } from './shell'

const plot = { top: 26, bottom: 144 }

export function V3Place({ place, answer }: { place: Place; answer: Answer }) {
  const [month, setMonth] = useState(answer.month)
  const highs = place.weather.map((weather) => fahrenheit(weather.highC))
  const lows = place.weather.map((weather) => fahrenheit(weather.lowC))
  // at least 40 degrees tall, so an even climate looks even
  const middle = (Math.max(...highs) + Math.min(...lows)) / 2
  const half = Math.max(20, (Math.max(...highs) - Math.min(...lows)) / 2)
  const top = middle + half
  const bottom = middle - half
  const y = (value: number) =>
    plot.top + ((top - value) / (top - bottom)) * (plot.bottom - plot.top)
  const entry = answer.places.find((item) => item.place === place.slug)
  const quotes = new Map(
    [...(entry?.claims ?? []), ...(entry?.caution ? [entry.caution] : [])].map(
      (claim) => [claim.cite.passage, claim.cite.quote],
    ),
  )
  return (
    <V3Shell>
      <h1 className="v3-question">{place.name}</h1>
      <p className="v3-sub">
        {place.region}, {place.country}. US advisory{' '}
        <a href={place.advisory.url}>{advisoryLine(place)}</a>
        {place.advisory.reason && `, for ${place.advisory.reason}`}, issued{' '}
        {formatDay(place.advisory.updatedAt)}.
      </p>
      <figure className="v3-chart">
        <figcaption>
          <h2 className="v3-h">Usual high and low, °F</h2>
          <span>
            <b>{monthNames[month]}:</b> {weatherLine(place, month)}
          </span>
          <MonthStepper month={month} setMonth={setMonth} />
        </figcaption>
        <MonthScope month={month}>
          <MonthTrack className="v3-plot" month={month} setMonth={setMonth}>
            {place.weather.map((weather, at) => {
              const high = highs[at]!
              const low = lows[at]!
              return (
                <div className="v3-col" key={monthNames[at]}>
                  <b>{monthNames[at]?.slice(0, 3)}</b>
                  <svg role="img" aria-label={`${high} to ${low} degrees`}>
                    <rect
                      className="v3-bar"
                      data-heat={heat(high)}
                      x="50%"
                      width={22}
                      rx={6}
                      y={y(high)}
                      height={Math.max(4, y(low) - y(high))}
                    />
                    <text x="50%" y={y(high) - 7}>
                      {high}
                    </text>
                    <text x="50%" y={y(low) + 18}>
                      {low}
                    </text>
                  </svg>
                  {weather.wetDays} wet
                </div>
              )
            })}
          </MonthTrack>
        </MonthScope>
      </figure>
      <section className="v3-says">
        <h2 className="v3-h">What the guide says</h2>
        <p>
          Bold words support the answer to{' '}
          <Link href={travelPaths.answer('3', answer.id)}>
            {answer.question}
          </Link>
          .
        </p>
        <dl>
          {place.passages.map((id) => {
            const passage = getPassage(id)
            const { before, quote, after } = splitQuote(
              passage.text,
              quotes.get(id) ?? '',
            )
            return (
              <div key={id}>
                <dt>{passage.section}</dt>
                <dd>
                  {before}
                  {quote && <b>{quote}</b>}
                  {after}
                </dd>
              </div>
            )
          })}
        </dl>
        <p>
          <a href={place.articleUrl}>Read all of {place.name} on Wikivoyage</a>.
          Edited {formatDay(place.revisedAt)}.
        </p>
      </section>
    </V3Shell>
  )
}
