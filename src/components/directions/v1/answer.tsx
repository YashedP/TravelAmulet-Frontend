'use client'

import Link from 'next/link'
import { useState } from 'react'

import {
  getPlace,
  type Answer,
  type Citation,
  type Claim,
} from '@/fixtures/travel'
import { advisoryLine, monthNames, weatherLine } from '@/lib/travel/format'
import { travelPaths, type AnswerState } from '@/lib/travel/routes'
import { useAnswerStream } from '@/lib/travel/use-answer-stream'

import { V1Shell } from './shell'
import { V1Claim, V1Sheet } from './source'

type Picked = { key: string; cite: Citation } | null

export function V1Answer({
  answer,
  state,
}: {
  answer: Answer
  state: AnswerState
}) {
  const searchOnly = state === 'search-only'
  const stream = useAnswerStream(answer, state === 'streaming')
  const firstLead = answer.lead.findIndex((segment) => segment.cite)
  const firstCite = searchOnly
    ? answer.places[0]?.claims[0]?.cite
    : answer.lead[firstLead]?.cite
  const [choice, setChoice] = useState<Picked | undefined>()
  const opening: Picked = firstCite
    ? {
        key: searchOnly ? `${answer.places[0]?.place}-0` : `lead-${firstLead}`,
        cite: firstCite,
      }
    : null
  // while the answer is being written, the sheet opens with the first source
  const ready = searchOnly || stream.lead.length > firstLead + 1
  const picked = choice === undefined ? (ready ? opening : null) : choice
  const pick = (key: string, cite: Citation) =>
    setChoice(
      picked?.key === key && matchMedia('(max-width: 1023px)').matches
        ? null
        : { key, cite },
    )
  const slip = (key: string) =>
    picked?.key === key && (
      <div className="v1-slip">
        <V1Sheet cite={picked.cite} />
      </div>
    )

  const starts = answer.places.map((_, index) =>
    answer.places
      .slice(0, index)
      .reduce((sum, e) => sum + e.claims.length + (e.caution ? 1 : 0), 0),
  )

  return (
    <V1Shell>
      <h1 className="v1-title v1-question">{answer.question}</h1>
      <p className="v1-status" role="status">
        {searchOnly &&
          'Written answers are unavailable right now. These are the places and passages that match best.'}
        {stream.phase === 'searching' && 'Reading the travel guide'}
      </p>
      <div className="v1-answer">
        <div>
          {!searchOnly && stream.lead.length > 0 && (
            <>
              <p className="v1-lead">
                {stream.lead.map((segment, index) =>
                  segment.cite ? (
                    <V1Claim
                      key={index}
                      cite={segment.cite}
                      chip={false}
                      active={picked?.key === `lead-${index}`}
                      onPick={() => pick(`lead-${index}`, segment.cite!)}
                    >
                      {segment.text}
                    </V1Claim>
                  ) : (
                    <span key={index}>{segment.text}</span>
                  ),
                )}
                {stream.phase === 'writing' && stream.claims === 0 && (
                  <span className="v1-caret" aria-hidden="true" />
                )}
              </p>
              {picked?.key.startsWith('lead-') && slip(picked.key)}
            </>
          )}
          <ol className="v1-places">
            {answer.places.map((entry, index) => {
              const place = getPlace(entry.place)
              const all: readonly Claim[] = entry.caution
                ? [...entry.claims, entry.caution]
                : entry.claims
              const written = searchOnly
                ? entry.claims
                : all.slice(0, Math.max(0, stream.claims - starts[index]!))
              return (
                <li className="v1-place" key={entry.place}>
                  <h2>
                    <span className="v1-rank">{index + 1}</span>
                    <Link href={travelPaths.place('1', place.slug, answer.id)}>
                      {place.name}
                    </Link>
                    <small>
                      {place.region}, {place.country}
                    </small>
                  </h2>
                  <dl className="v1-facts">
                    <dt>{monthNames[answer.month]}</dt>
                    <dd>{weatherLine(place, answer.month)}</dd>
                    <dt>US advisory</dt>
                    <dd>
                      <a href={place.advisory.url}>{advisoryLine(place)}</a>
                      {place.advisory.reason &&
                        `, for ${place.advisory.reason}`}
                    </dd>
                  </dl>
                  <ul className="v1-claims">
                    {written.map((claim, at) => {
                      const key = `${entry.place}-${at}`
                      return (
                        <li key={key}>
                          {claim === entry.caution && <b>Careful: </b>}
                          <V1Claim
                            cite={claim.cite}
                            active={picked?.key === key}
                            onPick={() => pick(key, claim.cite)}
                          >
                            {searchOnly ? (
                              <span className="v1-quote">
                                “{claim.cite.quote}”
                              </span>
                            ) : (
                              claim.text
                            )}
                          </V1Claim>
                          {slip(key)}
                        </li>
                      )
                    })}
                  </ul>
                </li>
              )
            })}
          </ol>
          {(searchOnly || stream.phase === 'done') && (
            <p className="v1-unchecked">
              <b>Not checked: </b>
              {answer.notChecked}
            </p>
          )}
        </div>
        <aside className="v1-aside" aria-live="polite">
          {picked && <V1Sheet cite={picked.cite} />}
        </aside>
      </div>
    </V1Shell>
  )
}
