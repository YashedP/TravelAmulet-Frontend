'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import type { ApiCite, ApiClimate, ApiPlacePage } from '@/lib/api/travel-types'
import {
  climateLine,
  climateSpot,
  fahrenheit,
  formatDay,
  monthLabel,
  monthNames,
  sectionLabel,
} from '@/lib/travel/format'
import { quoteRange } from '@/lib/travel/passage'
import { travelPaths } from '@/lib/travel/routes'

import { AdvisoryText } from './advisory'
import { ClimateSource } from './climate'
import { heat } from './heat'
import { MonthName, MonthScope, MonthStepper, MonthTrack } from './months'
import { Notice } from './notice'
import { Foldable, PassageText } from './passage'

const plot = { top: 26, bottom: 144 }

export function PlacePage({
  page: { place, breadcrumb, passages, cites, question },
  answerId,
  month,
}: {
  page: ApiPlacePage
  /** The answer the visitor came from. */
  answerId?: string
  /** The month they were looking at, 0 is January. */
  month: number | null
}) {
  const above = breadcrumb.slice(0, -1)
  const marked = (id: string, text: string) =>
    cites.filter(
      (cite: ApiCite) => cite.passage_id === id && quoteRange(text, cite),
    )
  const anyMarked = passages.some(({ id, text }) => marked(id, text).length)
  return (
    <>
      {above.length > 0 && (
        <nav className="ta-above" aria-label="Where this is">
          <ol>
            {above.map(({ id, name }, index) => (
              <li key={index}>
                {id ? (
                  <Link prefetch={false} href={travelPaths.place(id)}>
                    {name}
                  </Link>
                ) : (
                  name
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <h1 className="ta-question">{place.name}</h1>
      <p className="ta-sub">
        <AdvisoryText place={place} />.
      </p>
      {place.climate ? (
        <ClimateChart
          climate={place.climate}
          spot={climateSpot(place)}
          asked={month}
        />
      ) : place.climate_status === 'no_location' ? (
        <Notice title="No climate for this area.">
          It is too large for one set of numbers. Its towns have their own.
        </Notice>
      ) : (
        <Notice title="No weather for this place yet.">
          We asked for it just now. Look again in a minute.
        </Notice>
      )}
      <section className="ta-says">
        <h2 className="ta-h">What the guide says</h2>
        {question && answerId && (
          <p>
            {anyMarked ? 'The marked words are the source for ' : 'You asked: '}
            <Link
              prefetch={false}
              href={travelPaths.answer(answerId, question)}
            >
              {question}
            </Link>
          </p>
        )}
        <dl>
          {passages.map(({ id, section, text }) => {
            const own = marked(id, text)
            const name = sectionLabel(section)
            return (
              <div key={id}>
                <dt>{name}</dt>
                <dd>
                  <Foldable text={text} name={name} open={own.length > 0}>
                    <PassageText
                      text={text}
                      cites={own}
                      mark={(words, key) => (
                        <DrawnMark key={key}>{words}</DrawnMark>
                      )}
                    />
                  </Foldable>
                </dd>
              </div>
            )
          })}
        </dl>
        <p>
          <a href={place.article_url}>Read all of {place.name} on Wikivoyage</a>
          . Edited {formatDay(place.revised_at)}.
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
  spot,
  asked,
}: {
  climate: ApiClimate
  spot: string | undefined
  asked: number | null
}) {
  const [month, setMonth] = useState(asked)
  const highs = climate.months.map((weather) => fahrenheit(weather.high_c))
  const lows = climate.months.map((weather) => fahrenheit(weather.low_c))
  // at least 40 degrees tall, so an even climate looks even
  const middle = (Math.max(...highs) + Math.min(...lows)) / 2
  const half = Math.max(20, (Math.max(...highs) - Math.min(...lows)) / 2)
  const y = (value: number) =>
    plot.top + ((middle + half - value) / (half * 2)) * (plot.bottom - plot.top)
  return (
    <figure className="ta-chart">
      <figcaption>
        <h2 className="ta-h">Usual high and low{spot && ` at ${spot}`}, °F</h2>
        <MonthStepper month={month} setMonth={setMonth} />
        {/* a line of its own, so that its length never moves the stepper */}
        <span className="ta-chart-month">
          <b>{monthLabel(month)}:</b> {climateLine(climate, month)}
        </span>
      </figcaption>
      <MonthScope month={month}>
        <MonthTrack className="ta-plot" setMonth={setMonth}>
          {climate.months.map((weather, at) => {
            const high = highs[at]!
            const low = lows[at]!
            return (
              <div className="ta-col" key={monthNames[at]}>
                <b>
                  <MonthName month={at} />
                </b>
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
                {weather.wet_days} wet
              </div>
            )
          })}
        </MonthTrack>
      </MonthScope>
      <ClimateSource climate={climate} />
    </figure>
  )
}
