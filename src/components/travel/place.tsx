'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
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
import { paramMonth, travelPaths } from '@/lib/travel/routes'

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
}: {
  page: ApiPlacePage
  /** What the place is, in the guide's own first sentence. */
  sentence?: string
  /** The answer the visitor came from. */
  answerId?: string
}) {
  // The address holds the month, so a reload, Back and a link somebody sends
  // all start with it. The router follows an address later than a finger that
  // presses again, so the page counts for itself.
  const [month, setMonth] = useState(paramMonth(useSearchParams().get('month')))
  // whoever pressed "Look again" is led to what has come
  const [looked, setLooked] = useState(false)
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
            window.history.replaceState(
              null,
              '',
              travelPaths.place(place.id, from(chosen)),
            )
          }}
          arrived={looked}
        />
      ) : place.climate_status === 'no_location' ? (
        <Notice title="No climate for this area.">
          It is too large for one set of numbers. Its towns have their own.
        </Notice>
      ) : (
        <NoWeatherYet onLook={() => setLooked(true)} />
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
function NoWeatherYet({ onLook }: { onLook: () => void }) {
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
          // not `disabled`: that would take the focus away
          aria-disabled={looking}
          onClick={(event) => {
            if (looking) return
            // Safari does not focus a button that is pressed
            event.currentTarget.focus()
            setAgain(true)
            onLook()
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
  arrived,
}: MonthControl & {
  climate: ApiClimate
  spot: string | undefined
  /** It came after "Look again", whose button is gone, so it takes the focus. */
  arrived: boolean
}) {
  const highs = climate.months.map((weather) => fahrenheit(weather.high_c))
  const lows = climate.months.map((weather) => fahrenheit(weather.low_c))
  // at least 40 degrees tall, so an even climate looks even
  const middle = (Math.max(...highs) + Math.min(...lows)) / 2
  const half = Math.max(20, (Math.max(...highs) - Math.min(...lows)) / 2)
  const y = (value: number) =>
    plot.top + ((middle + half - value) / (half * 2)) * (plot.bottom - plot.top)
  const facts = climateFacts(climate)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // the button took the focus with it, unless the reader had moved on
    if (arrived && document.activeElement === document.body)
      heading.current?.focus({ preventScroll: true })
  }, [arrived])
  return (
    <figure className="ta-chart">
      <figcaption>
        <h2 className="ta-h" ref={heading} tabIndex={arrived ? -1 : undefined}>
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
