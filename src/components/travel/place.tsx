'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import {
  getPassage,
  type Answer,
  type Climate,
  type Place,
} from '@/fixtures/travel'
import {
  climateLine,
  fahrenheit,
  formatDay,
  monthLabel,
  monthNames,
  splitQuote,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { AdvisoryText } from './advisory'
import { heat } from './heat'
import { MonthScope, MonthStepper, MonthTrack } from './months'
import { Notice } from './notice'

const plot = { top: 26, bottom: 144 }

export function PlacePage({
  place,
  answer,
}: {
  place: Place
  answer: Answer | undefined
}) {
  const entry = answer?.places.find((item) => item.place === place.slug)
  const quotes = new Map(
    [...(entry?.claims ?? []), ...(entry?.caution ? [entry.caution] : [])].map(
      (claim) => [claim.cite.passage, claim.cite.quote],
    ),
  )
  return (
    <>
      <h1 className="ta-question">{place.name}</h1>
      <p className="ta-sub">
        {place.region && `${place.region}, ${place.country}. `}
        <AdvisoryText place={place} />
        {place.advisory && `, issued ${formatDay(place.advisory.updatedAt)}`}.
      </p>
      {place.climate ? (
        <ClimateChart climate={place.climate} asked={answer?.month ?? null} />
      ) : (
        <Notice title="No climate data for this place." />
      )}
      <section className="ta-says">
        <h2 className="ta-h">What the guide says</h2>
        {answer && (
          <p>
            Marked words support the answer to{' '}
            <Link href={travelPaths.answer(answer.id)}>{answer.question}</Link>
          </p>
        )}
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
                  {quote && <DrawnMark>{quote}</DrawnMark>}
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
    </>
  )
}

/** Draws its marker once, when the words first come into view. */
function DrawnMark({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const mark = ref.current
    if (!mark) return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        mark.classList.add('ta-draw')
        seen.disconnect()
      },
      { threshold: 0.4 },
    )
    seen.observe(mark)
    return () => seen.disconnect()
  }, [])
  return (
    <mark className="ta-mark" ref={ref}>
      {children}
    </mark>
  )
}

function ClimateChart({
  climate,
  asked,
}: {
  climate: Climate
  asked: number | null
}) {
  const [month, setMonth] = useState(asked)
  const highs = climate.months.map((weather) => fahrenheit(weather.highC))
  const lows = climate.months.map((weather) => fahrenheit(weather.lowC))
  // at least 40 degrees tall, so an even climate looks even
  const middle = (Math.max(...highs) + Math.min(...lows)) / 2
  const half = Math.max(20, (Math.max(...highs) - Math.min(...lows)) / 2)
  const y = (value: number) =>
    plot.top + ((middle + half - value) / (half * 2)) * (plot.bottom - plot.top)
  return (
    <figure className="ta-chart">
      <figcaption>
        <h2 className="ta-h">Usual high and low, °F</h2>
        <span>
          <b>
            {monthLabel(month)}
            {climate.at && ` at ${climate.at}`}:
          </b>{' '}
          {climateLine(climate, month)}
        </span>
        <MonthStepper month={month} setMonth={setMonth} />
      </figcaption>
      <MonthScope month={month}>
        <MonthTrack className="ta-plot" month={month} setMonth={setMonth}>
          {climate.months.map((weather, at) => {
            const high = highs[at]!
            const low = lows[at]!
            return (
              <div className="ta-col" key={monthNames[at]}>
                <b>{monthNames[at]?.slice(0, 3)}</b>
                <svg role="img" aria-label={`${high} to ${low} degrees`}>
                  <rect
                    className="ta-bar-range"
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
  )
}
