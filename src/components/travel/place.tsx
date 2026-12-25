'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'

import type { ApiCite, ApiClimate, ApiPlacePage } from '@/lib/api/travel-types'
import {
  climateFacts,
  climateLine,
  climateSpot,
  fahrenheit,
  formatDay,
  monthLabel,
  monthNames,
  sectionLabel,
  shortName,
  stepsAbove,
} from '@/lib/travel/format'
import { quoteRange } from '@/lib/travel/passage'
import { travelPaths } from '@/lib/travel/routes'

import { AdvisoryLine } from './advisory'
import { ClimateSource } from './climate'
import { heat } from './heat'
import {
  MonthName,
  MonthScope,
  MonthStepper,
  MonthTrack,
  type MonthControl,
} from './months'
import { Notice } from './notice'
import { Foldable, PassageText } from './passage'

const plot = { top: 26, bottom: 144 }

export function PlacePage({
  page: { place, breadcrumb, passages, cites, question },
  sentence,
  answerId,
  asked,
}: {
  page: ApiPlacePage
  /** What the place is, in the guide's own first sentence. */
  sentence?: string
  /** The answer the visitor came from. */
  answerId?: string
  /** The month they were looking at, 0 is January. */
  asked: number | null
}) {
  const [month, setMonth] = useState(asked)
  const from = (at: number | null) => ({
    answer: answerId,
    month: at === null ? null : at + 1,
  })
  const name = shortName(place.name)
  const marked = (id: string, text: string) =>
    cites.filter(
      (cite: ApiCite) => cite.passage_id === id && quoteRange(text, cite),
    )
  const anyMarked = passages.some(({ id, text }) => marked(id, text).length)
  return (
    <>
      {question && answerId && (
        <p className="ta-way-back">
          <Link prefetch={false} href={travelPaths.answer(answerId, question)}>
            Your answer: {question}
          </Link>
        </p>
      )}
      <Above
        steps={stepsAbove(breadcrumb)}
        country={place.country}
        href={(id) => travelPaths.place(id, from(month))}
      />
      <h1 className="ta-question">{name}</h1>
      {sentence && <p className="ta-sub">{sentence}</p>}
      <AdvisoryLine place={place} />
      {place.climate ? (
        <ClimateChart
          climate={place.climate}
          spot={climateSpot(place)}
          month={month}
          setMonth={(chosen) => {
            setMonth(chosen)
            // a reload, and a link somebody sends, show the same month
            window.history.replaceState(
              null,
              '',
              travelPaths.place(place.id, from(chosen)),
            )
          }}
        />
      ) : place.climate_status === 'no_location' ? (
        <Notice title="No climate for this area.">
          It is too large for one set of numbers. Its towns have their own.
        </Notice>
      ) : (
        <NoWeatherYet />
      )}
      <section className="ta-says">
        <h2 className="ta-h">What the guide says</h2>
        {question && anyMarked && (
          <p>The marked words are the source for {question}</p>
        )}
        <dl>
          {passages.map(({ id, section, text }) => {
            const own = marked(id, text)
            const title = sectionLabel(section)
            return (
              <div key={id}>
                <dt>{title}</dt>
                <dd>
                  <Foldable text={text} name={title} open={own.length > 0}>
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
          <a href={place.article_url}>Read all of {name} on Wikivoyage</a>.
          Edited {formatDay(place.revised_at)}.
        </p>
      </section>
    </>
  )
}

/** Where the place is. A phone shows its country and the step just above it. */
function Above({
  steps,
  country,
  href,
}: {
  steps: ReturnType<typeof stepsAbove>
  country: string | null
  href: (id: string) => string
}) {
  if (steps.length === 0) return null
  return (
    <nav className="ta-above" aria-label="Where this is">
      <ol>
        {steps.map(({ id, name }, at) => (
          <li
            key={at}
            data-near={name === country || at === steps.length - 1 || undefined}
          >
            {id ? (
              <Link prefetch={false} href={href(id)}>
                {name}
              </Link>
            ) : (
              name
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** This visit made the API ask for the weather, so a minute later it is there. */
function NoWeatherYet() {
  const router = useRouter()
  const [looking, look] = useTransition()
  const [again, setAgain] = useState(false)
  return (
    <Notice
      title="No weather for this place yet."
      action={
        <button
          type="button"
          className="ta-back"
          disabled={looking}
          onClick={() => {
            setAgain(true)
            look(() => router.refresh())
          }}
        >
          Look again
        </button>
      }
    >
      <span role="status">
        {again && !looking
          ? 'Still nothing. Look again in a minute.'
          : 'We asked for it just now. Look again in a minute.'}
      </span>
    </Notice>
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
  month,
  setMonth,
}: MonthControl & {
  climate: ApiClimate
  spot: string | undefined
}) {
  const highs = climate.months.map((weather) => fahrenheit(weather.high_c))
  const lows = climate.months.map((weather) => fahrenheit(weather.low_c))
  // at least 40 degrees tall, so an even climate looks even
  const middle = (Math.max(...highs) + Math.min(...lows)) / 2
  const half = Math.max(20, (Math.max(...highs) - Math.min(...lows)) / 2)
  const y = (value: number) =>
    plot.top + ((middle + half - value) / (half * 2)) * (plot.bottom - plot.top)
  const facts = climateFacts(climate)
  return (
    <figure className="ta-chart">
      <figcaption>
        <h2 className="ta-h">
          Usual high and low{spot && ` at ${spot}`},{'\u00a0'}°F
        </h2>
        {facts.length > 0 && (
          <p>
            {facts.map((fact) => (
              <span key={fact}>{fact} </span>
            ))}
          </p>
        )}
        <MonthStepper month={month} setMonth={setMonth} />
      </figcaption>
      <MonthScope month={month} className="ta-plot-row">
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
                {weather.wet_days}
                <span className="sr-only"> wet days</span>
              </div>
            )
          })}
        </MonthTrack>
        <span className="ta-wet" aria-hidden="true">
          wet days
        </span>
      </MonthScope>
      {/* below the year, so that its length moves nothing that is pressed */}
      <p className="ta-chart-month">
        <b>{monthLabel(month)}:</b> {climateLine(climate, month)}
      </p>
      <ClimateSource climate={climate} />
    </figure>
  )
}
