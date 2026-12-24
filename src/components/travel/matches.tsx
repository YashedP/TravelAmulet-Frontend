'use client'

import Link from 'next/link'
import { useState } from 'react'

import type { ApiAnswer, ApiPassage } from '@/lib/api/travel-types'
import { sectionLabel } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'
import { cn } from '@/lib/utils'

import { AdvisoryText } from './advisory'
import { ClimateSource, PlaceClimate } from './climate'
import { MonthRow, MonthScope } from './months'
import { Foldable, PassageLink, PassageText } from './passage'

/**
 * What search found, without the model: each place with the passages that
 * brought it here, its year and its advisory. Nobody has read the needs out
 * of the question, so there is no table of them; the guide's own words get
 * the width instead.
 */
export function Matches({
  answer,
  month,
  setMonth,
  asked,
}: {
  answer: ApiAnswer
  month: number | null
  setMonth: (month: number | null) => void
  asked: number | null
}) {
  const climates = answer.places.flatMap(({ place }) => place.climate ?? [])
  const credit = climates[0]
  return (
    <MonthScope month={month}>
      {credit ? (
        <div className="ta-matches-head">
          <MonthRow month={month} setMonth={setMonth} asked={asked} />
        </div>
      ) : (
        <p className="ta-note">
          Climate is not available for these places yet. The free weather source
          has a daily limit.
        </p>
      )}
      <ol className={cn('ta-matches', !credit && 'ta-matches-plain')}>
        {answer.places.map(({ rank, place, matches }) => (
          <li key={place.id}>
            <div className="ta-match-place">
              <h2>
                {rank}{' '}
                <Link
                  prefetch={false}
                  href={travelPaths.place(place.id, {
                    answer: answer.id,
                    month: month === null ? null : month + 1,
                  })}
                >
                  {place.name}
                </Link>
              </h2>
              <p>
                {[place.region, place.country]
                  .filter((part) => part && part !== place.name)
                  .join(', ')}
              </p>
              <p className="ta-match-advice">
                <AdvisoryText place={place} />
              </p>
            </div>
            <div className="ta-match-says">
              <Passages
                name={place.name}
                passages={matches.flatMap(
                  ({ passage_id: id }) => answer.passages[id] ?? [],
                )}
              />
            </div>
            {credit && (
              <div className="ta-match-year">
                <PlaceClimate place={place} month={month} setMonth={setMonth} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {credit && <ClimateSource climate={credit} />}
    </MonthScope>
  )
}

/** The best passage. The others are weaker, so they wait behind a button. */
function Passages({
  name,
  passages,
}: {
  name: string
  passages: readonly ApiPassage[]
}) {
  const [all, setAll] = useState(false)
  const others = passages.length - 1
  return (
    <>
      {(all ? passages : passages.slice(0, 1)).map((passage) => {
        const section = sectionLabel(passage.section)
        return (
          <section key={passage.id}>
            <h3>{section}</h3>
            <Foldable
              text={passage.text}
              name={`${passage.article}, ${section}`}
            >
              <PassageText text={passage.text} />
            </Foldable>
            <p className="ta-match-source">
              <PassageLink passage={passage} />
            </p>
          </section>
        )
      })}
      {others > 0 && (
        <button
          type="button"
          className="ta-back"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all
            ? 'Show only the best passage'
            : others === 1
              ? 'Show 1 more passage'
              : `Show ${others} more passages`}
          <span className="sr-only"> about {name}</span>
        </button>
      )}
    </>
  )
}
