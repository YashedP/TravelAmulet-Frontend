'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import type { ApiClimate, ApiPlacePage } from '@/lib/api/travel-types'
import {
  climateFacts,
  climateLine,
  climateSpot,
  fahrenheit,
  formatDay,
  monthLabel,
  monthNames,
  shortName,
  stepsAbove,
} from '@/lib/travel/format'
import type { Found } from '@/lib/travel/found'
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
import {
  AlsoFound,
  AskWhereToGo,
  FoundPassages,
  MoreFromGuide,
  PlacesInside,
} from './place-guide'

const plot = { top: 26, bottom: 144 }

export function PlacePage({
  page: { place, breadcrumb, passages, question, inside },
  found,
  sentence,
  answerId,
}: {
  page: ApiPlacePage
  /** What the answer they came from says about this place. */
  found: Found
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
  const href = (id: string) => travelPaths.place(id, from(month))
  const choose = (chosen: number) => {
    setMonth(chosen)
    window.history.replaceState(
      null,
      '',
      travelPaths.place(place.id, from(chosen)),
    )
  }
  const within = <PlacesInside name={name} inside={inside} href={href} />
  return (
    // one month for the place and for those it is compared with
    <MonthScope month={month}>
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
        href={href}
      />
      <h1 className="ta-question">{name}</h1>
      {sentence && <p className="ta-sub">{sentence}</p>}
      <AdvisoryLine place={place} />
      {place.climate ? (
        <ClimateChart
          climate={place.climate}
          spot={climateSpot(place)}
          month={month}
          setMonth={choose}
          arrived={looked}
        />
      ) : place.climate_status === 'no_location' ? (
        <Notice title="No climate for this area.">
          It is too large for one set of numbers. Its towns have their own.
        </Notice>
      ) : (
        <NoWeatherYet onLook={() => setLooked(true)} />
      )}
      {!place.climate && within}
      <FoundPassages passages={found.passages} />
      <MoreFromGuide passages={passages} found={found.passages}>
        <p>
          <a href={place.article_url}>Read all of {name} on Wikivoyage</a>.
          Edited {formatDay(place.revised_at)}.
        </p>
      </MoreFromGuide>
      <AlsoFound
        others={found.others}
        credited={place.climate !== null}
        setMonth={choose}
        href={href}
      />
      {place.climate && within}
      <AskWhereToGo />
    </MonthScope>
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
          ? 'Still nothing. On a busy day it can take until tomorrow.'
          : 'It usually comes within a minute. On a busy day it can take until tomorrow.'}
      </span>
    </Notice>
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
      <div className="ta-plot-row">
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
      </div>
      {/* below the year, so that its length moves nothing that is pressed */}
      <p className="ta-chart-month">
        <b>{monthLabel(month)}:</b> {climateLine(climate, month)}
      </p>
      <ClimateSource climate={climate} />
    </figure>
  )
}
