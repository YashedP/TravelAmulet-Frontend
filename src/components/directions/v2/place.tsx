'use client'

import Link from 'next/link'
import { useMemo } from 'react'

import { getPassage, type Answer, type Place } from '@/fixtures/travel'
import {
  advisoryLine,
  fahrenheit,
  formatDay,
  monthNames,
  splitQuote,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { V2Map, type Pin } from './map'
import { V2Shell } from './shell'

export function V2Place({ place, answer }: { place: Place; answer: Answer }) {
  const pins = useMemo<Pin[]>(
    () => [
      {
        id: place.slug,
        name: place.name,
        lat: place.lat,
        lon: place.lon,
        map: place.map,
      },
    ],
    [place],
  )
  const entry = answer.places.find((item) => item.place === place.slug)
  const quotes = new Map(
    [...(entry?.claims ?? []), ...(entry?.caution ? [entry.caution] : [])].map(
      (claim) => [claim.cite.passage, claim.cite.quote],
    ),
  )
  return (
    <V2Shell map={<V2Map pins={pins} selected={place.slug} />}>
      <div className="v2-answer">
        <h1 className="v2-title">{place.name}</h1>
        <p>
          {place.region}, {place.country}
        </p>
        <h2 className="v2-h">US advisory</h2>
        <p>
          <a href={place.advisory.url}>{advisoryLine(place)}</a>
          {place.advisory.reason && `, for ${place.advisory.reason}`}. Issued{' '}
          {formatDay(place.advisory.updatedAt)}.
        </p>
        <h2 className="v2-h">Weather by month</h2>
        <p>Usual daytime high, night low and days with rain.</p>
        <ol className="v2-year">
          {place.weather.map((weather, month) => (
            <li
              key={monthNames[month]}
              data-asked={month === answer.month || undefined}
            >
              {monthNames[month]?.slice(0, 3)}
              <b>{fahrenheit(weather.highC)}°F</b>
              {fahrenheit(weather.lowC)}°F
              <br />
              {weather.wetDays} wet
            </li>
          ))}
        </ol>
        <section className="v2-says">
          <h2 className="v2-h">What the guide says</h2>
          <p>
            Bold words support the answer to{' '}
            <Link href={travelPaths.answer('2', answer.id)}>
              {answer.question}
            </Link>
            .
          </p>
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
                  {quote && <b>{quote}</b>}
                  {after}
                </p>
              </article>
            )
          })}
          <p className="v2-unchecked">
            <a href={place.articleUrl}>
              Read all of {place.name} on Wikivoyage
            </a>
            . Edited {formatDay(place.revisedAt)}.
          </p>
        </section>
      </div>
    </V2Shell>
  )
}
