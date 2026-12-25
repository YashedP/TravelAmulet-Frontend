'use client'

import Link from 'next/link'
import { useId, useState, type ReactNode } from 'react'

import { frontendPaths } from '@/config/paths'
import type {
  ApiAnswer,
  ApiPassage,
  ApiPlace,
  ApiRankedPlace,
} from '@/lib/api/travel-types'
import { formatLocalTime, sectionLabel } from '@/lib/travel/format'
import { matchedSentence, opening } from '@/lib/travel/passage'
import { travelPaths } from '@/lib/travel/routes'
import { useHydrated } from '@/lib/use-hydrated'

import { AdvisoryShort } from './advisory'
import { ClimateSource, PlaceClimate } from './climate'
import { MonthRow, MonthScope } from './months'
import { WeatherMissing } from './no-weather'
import { Foldable, PassageLink, PassageText } from './passage'
import { noVerdict, plural, whyNothing } from './progress'
import { noteAsked } from './use-ask'

/**
 * What search found, without the model: each place with the guide's sentence
 * that is closest to the question, its year and its advisory. Nobody has read
 * the needs out of the question, so there is no table of them.
 */
export function Matches({
  answer,
  month,
  setMonth,
  asked,
  again,
}: {
  answer: ApiAnswer
  month: number | null
  setMonth: (month: number | null) => void
  asked: number | null
  /** Asks the question again, when only a part of search answered. */
  again?: () => void
}) {
  const credit = answer.places.find(({ place }) => place.climate)?.place.climate
  return (
    <MonthScope month={month}>
      <div className="ta-matches-top">
        <Found answer={answer} again={again} />
        {credit && (
          <div className="ta-matches-head">
            <MonthRow month={month} setMonth={setMonth} asked={asked} />
          </div>
        )}
      </div>
      <ol className="ta-matches">
        {answer.places.map((entry) => {
          const { rank, place } = entry
          return (
            <li
              key={place.id}
              data-place={place.id}
              data-dry={place.climate ? undefined : 'true'}
            >
              <div>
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
                <div className="ta-match-facts">
                  <Whereabouts place={place} />
                  <p>
                    <AdvisoryShort place={place} />
                  </p>
                  {credit && !place.climate && (
                    <WeatherMissing places={[place]} />
                  )}
                </div>
              </div>
              <div className="ta-match-says">
                <Says entry={entry} passages={answer.passages} />
              </div>
              {place.climate && (
                <div>
                  <PlaceClimate
                    place={place}
                    month={month}
                    setMonth={setMonth}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <p className="ta-own-words">
        These are the guide’s own words. No model has rewritten them.{' '}
        <Link href={frontendPaths.how}>How it works</Link>
      </p>
      {credit && <ClimateSource climate={credit} />}
    </MonthScope>
  )
}

/** `South Pacific Costa Rica, Costa Rica`, without the place's own name. */
export function Whereabouts({
  place,
}: {
  place: Pick<ApiPlace, 'name' | 'region' | 'country'>
}) {
  const parts = [place.region, place.country].filter(
    (part) => part && part !== place.name,
  )
  return parts.length > 0 && <p>{parts.join(', ')}</p>
}

/** What the list is, why nobody wrote about it, and what was not checked. */
function Found({ answer, again }: { answer: ApiAnswer; again?: () => void }) {
  const { reason, resets_at: resets, places } = answer
  // a model wrote, but too little of it held to show any
  const unsupported = answer.outcome === 'no_information'
  // the server does not know the visitor's time zone, so it only keeps the room
  const local = useHydrated()
  const limited = reason === 'daily_limit' || reason === 'visitor_limit'
  const unchecked = unsupported ? null : answer.not_checked
  const { length } = places
  return (
    <div className="ta-found">
      {unsupported ? (
        <>
          <p>
            {[noVerdict(answer), whyNothing(answer)].filter(Boolean).join(' ')}
          </p>
          <p>
            {length === 1
              ? 'This is the closest place'
              : 'These are the closest places'}{' '}
            that search found.
          </p>
          <Suggestion answer={answer} />
        </>
      ) : (
        <p>
          {plural(length)} from the travel guide
          {length > 1 ? (
            <>
              , <span className="whitespace-nowrap">closest match first.</span>
            </>
          ) : (
            '.'
          )}
        </p>
      )}
      {limited && (
        <p>
          {reason === 'daily_limit'
            ? 'Today’s limit for written answers is reached.'
            : 'You have used today’s written answers.'}
          {resets && (
            <span className={local ? undefined : 'invisible'}>
              {` Written answers return at ${local ? formatLocalTime(resets) : '12:00 AM'}.`}
            </span>
          )}
        </p>
      )}
      <p>
        <b>Not checked:</b>{' '}
        {unchecked
          ? `${unchecked} Safety is not checked either.`
          : 'budget and safety.'}
      </p>
      {answer.partial && again && <PartOfSearch again={again} />}
      {!credited(places) && (
        <WeatherMissing places={places.map(({ place }) => place)} />
      )}
    </div>
  )
}
const credited = (places: readonly ApiRankedPlace[]) =>
  places.some(({ place }) => place.climate)

/** The same question with one misspelled name corrected. It is only offered. */
export function Suggestion({
  answer: { suggested_question: suggestion },
}: {
  answer: ApiAnswer
}) {
  return (
    suggestion && (
      <p className="ta-suggestion">
        Did you mean{' '}
        <Link
          prefetch={false}
          href={travelPaths.ask(suggestion)}
          onNavigate={() => noteAsked(suggestion)}
        >
          “{suggestion}”
        </Link>
        ?
      </p>
    )
  )
}

/** One of the two searches was too slow, so there may be more to find. */
export function PartOfSearch({ again }: { again: () => void }) {
  return (
    <p>
      One part of the search was too slow, so better places may be missing.{' '}
      <button type="button" className="ta-back" onClick={again}>
        Ask again
      </button>
    </p>
  )
}

/** The guide's closest sentence, in quotation marks and never marked yellow:
    it is the best match, which does not prove anything. */
export function Quote({ children }: { children: string }) {
  return (
    <blockquote className="ta-quote">
      <p>“{children}”</p>
    </blockquote>
  )
}

/**
 * The closest sentence, or how the best passage starts when search knows no
 * sentence. The passage, its source and the weaker ones are one press away.
 */
function Says({
  entry: { place, matches },
  passages,
}: {
  entry: ApiRankedPlace
  passages: ApiAnswer['passages']
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const sentence = matchedSentence(matches, passages)
  const found = matches.flatMap(({ passage_id: key }) => passages[key] ?? [])
  const best = sentence?.passage ?? found[0]
  if (!best) return null
  const whole = open && (
    <div className="ta-passage" id={id}>
      <PassageText
        text={best.text}
        cites={sentence && [sentence.cite]}
        mark={(words, key) => <b key={key}>{words}</b>}
      />
    </div>
  )
  return (
    <>
      {sentence ? (
        <Quote>{sentence.words}</Quote>
      ) : (
        whole || <p className="ta-opening">{opening(best.text)}</p>
      )}
      <p className="ta-match-foot">
        <span>{sectionLabel(best.section)}</span>
        <button
          type="button"
          className="ta-back"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Show less' : 'Read the passage'}
          <span className="sr-only"> about {place.name}</span>
        </button>
      </p>
      {sentence && whole}
      {open && (
        <>
          <Source passage={best} />
          <Others
            name={place.name}
            passages={found.filter((passage) => passage !== best)}
          />
        </>
      )}
    </>
  )
}

/** The words alone, with their section, while the place is being checked. */
export function Words({
  entry: { matches },
  passages,
  note,
}: {
  entry: ApiRankedPlace
  passages: ApiAnswer['passages']
  /** Stands where the section does. */
  note?: string
}) {
  const sentence = matchedSentence(matches, passages)
  const best =
    sentence?.passage ??
    matches.flatMap(({ passage_id: key }) => passages[key] ?? [])[0]
  if (!best) return note ? <p>{note}</p> : null
  return (
    <>
      {sentence ? (
        <Quote>{sentence.words}</Quote>
      ) : (
        <p className="ta-opening">{opening(best.text)}</p>
      )}
      <p className="ta-match-foot">{note ?? sectionLabel(best.section)}</p>
    </>
  )
}

function Source({ passage }: { passage: ApiPassage }): ReactNode {
  return (
    <p className="ta-match-source">
      <PassageLink passage={passage} />
    </p>
  )
}

/** The weaker passages wait behind a button of their own. */
function Others({
  name,
  passages,
}: {
  name: string
  passages: readonly ApiPassage[]
}) {
  const [shown, setShown] = useState(false)
  const count = passages.length
  if (count === 0) return null
  return (
    <>
      <button
        type="button"
        className="ta-back"
        aria-expanded={shown}
        onClick={() => setShown(!shown)}
      >
        {shown
          ? 'Show only the best passage'
          : `Show ${count} more ${count === 1 ? 'passage' : 'passages'}`}
        <span className="sr-only"> about {name}</span>
      </button>
      {shown &&
        passages.map((passage) => {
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
              <Source passage={passage} />
            </section>
          )
        })}
    </>
  )
}
