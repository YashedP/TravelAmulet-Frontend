'use client'

import Link from 'next/link'
import { useState } from 'react'

import { CiteLink } from '@/components/directions/cite-link'
import {
  getPassage,
  getPlace,
  type Answer,
  type Claim,
  type Need,
} from '@/fixtures/travel'
import { advisoryLine, monthNames, weatherLine } from '@/lib/travel/format'
import { travelPaths, type AnswerState } from '@/lib/travel/routes'
import { useAnswerStream } from '@/lib/travel/use-answer-stream'

import { MonthScope, MonthStepper, YearStrip } from './months'
import { V3Passage } from './passage'
import { V3Shell } from './shell'

export function V3Answer({
  answer,
  state,
}: {
  answer: Answer
  state: AnswerState
}) {
  const searchOnly = state === 'search-only'
  const stream = useAnswerStream(answer, state === 'streaming')
  const [month, setMonth] = useState(answer.month)
  const [open, setOpen] = useState<string | null>(null)
  const [lit, setLit] = useState<string | null>(null)
  const toggle = (key: string) => setOpen(open === key ? null : key)
  const asked = monthNames[answer.month]!
  const chosen = monthNames[month]!
  // the question follows the month being looked at
  const now = (text: string) => text.replace(asked, chosen)
  const weather = answer.needs.find((need) => need.kind === 'weather')!
  const needs = answer.needs.filter((need) => need !== weather)
  const hasSafety = needs.some((need) => need.kind === 'safety')
  const leadCite = open?.startsWith('lead-')
    ? answer.lead[Number(open.slice(5))]?.cite
    : undefined
  const starts = answer.places.map((_, index) =>
    answer.places
      .slice(0, index)
      .reduce((sum, e) => sum + e.claims.length + (e.caution ? 1 : 0), 0),
  )

  return (
    <V3Shell>
      <h1 className="v3-question">
        {answer.phrases.map((phrase) =>
          phrase.need ? (
            <a
              key={phrase.text}
              href={`#need-${phrase.need}`}
              className="v3-phrase"
              aria-current={lit === phrase.need ? 'true' : undefined}
              onClick={(event) => {
                event.preventDefault()
                setLit(lit === phrase.need ? null : phrase.need!)
              }}
            >
              {now(phrase.text)}
            </a>
          ) : (
            <span key={phrase.text}>{phrase.text}</span>
          ),
        )}
      </h1>
      <p className="v3-status" role="status">
        {searchOnly &&
          'Written answers are unavailable right now. These are the places and passages that match best.'}
        {stream.phase === 'searching' && 'Reading the travel guide'}
      </p>
      {!searchOnly && stream.lead.length > 0 && (
        <p className="v3-lead">
          {stream.lead.map((segment, index) =>
            segment.cite ? (
              <CiteLink
                key={index}
                className="v3-cite"
                cite={segment.cite}
                active={open === `lead-${index}`}
                onPick={() => toggle(`lead-${index}`)}
              >
                {segment.text}
              </CiteLink>
            ) : (
              <span key={index}>{segment.text}</span>
            ),
          )}
        </p>
      )}
      {leadCite && (
        <div className="v3-lead-source">
          <V3Passage cite={leadCite} />
        </div>
      )}
      {month !== answer.month && (
        <p className="v3-note">
          Temperatures are for {chosen}. The answer was written for {asked}.
          <button
            type="button"
            className="v3-back"
            onClick={() => setMonth(answer.month)}
          >
            Back to {asked}
          </button>
        </p>
      )}
      <MonthScope month={month}>
        <div className="v3-phone-month">
          <span>Daytime high, °F</span>
          <MonthStepper month={month} setMonth={setMonth} />
        </div>
        <table className="v3-table">
          <colgroup>
            <col className="v3-col-place" />
            <col className="v3-col-year" />
            {needs.map((need) => (
              <col key={need.id} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Place</th>
              <th
                scope="col"
                id={`need-${weather.id}`}
                data-lit={lit === weather.id || undefined}
              >
                <div className="v3-year-head">
                  Daytime high, °F
                  <MonthStepper month={month} setMonth={setMonth} />
                </div>
              </th>
              {needs.map((need) => (
                <th
                  scope="col"
                  key={need.id}
                  id={`need-${need.id}`}
                  data-lit={lit === need.id || undefined}
                >
                  {need.label}
                </th>
              ))}
            </tr>
          </thead>
          {answer.places.map((entry, index) => {
            const place = getPlace(entry.place)
            const all: readonly Claim[] = entry.caution
              ? [...entry.claims, entry.caution]
              : entry.claims
            const count = searchOnly
              ? entry.claims.length
              : stream.claims - starts[index]!
            const complete = searchOnly || count >= all.length
            const finds = (need: Need) => {
              const mine = all
                .map((claim, at) => ({ claim, at }))
                .filter(({ claim }) => claim.need === need.id)
              const shown = mine.filter(({ at }) => at < count)
              if (shown.length)
                return shown.map(({ claim, at }) => {
                  const key = `${place.slug}-${at}`
                  return (
                    <p className="v3-find" key={key}>
                      <CiteLink
                        className="v3-claim"
                        cite={claim.cite}
                        active={open === key}
                        onPick={() => toggle(key)}
                      >
                        {claim === entry.caution && <b>Careful: </b>}
                        {searchOnly ? `“${claim.cite.quote}”` : claim.text}{' '}
                        <span className="v3-chip">
                          {getPassage(claim.cite.passage).section}
                        </span>
                      </CiteLink>
                    </p>
                  )
                })
              if (need === weather) return null
              return complete ? (
                <p className="v3-find">No passage found.</p>
              ) : (
                <div className="v3-wait" aria-hidden="true" />
              )
            }
            const openAt = all.findIndex(
              (_, at) => open === `${place.slug}-${at}`,
            )
            const advice = (
              <p className="v3-advice">
                US advisory{' '}
                <a href={place.advisory.url}>{advisoryLine(place)}</a>
                {place.advisory.reason && `, for ${place.advisory.reason}`}
              </p>
            )
            return (
              <tbody className="v3-group" key={place.slug}>
                <tr className="v3-row">
                  <th scope="row">
                    <h2>
                      {index + 1}{' '}
                      <Link
                        href={travelPaths.place('3', place.slug, answer.id)}
                      >
                        {place.name}
                      </Link>
                    </h2>
                    <p>
                      {place.region}, {place.country}
                    </p>
                    {!hasSafety && <div className="v3-under">{advice}</div>}
                  </th>
                  <td data-lit={lit === weather.id || undefined}>
                    <YearStrip
                      place={place}
                      month={month}
                      setMonth={setMonth}
                    />
                    <div className="v3-under">
                      <p>
                        <b>{chosen}:</b> {weatherLine(place, month)}
                      </p>
                      {finds(weather)}
                    </div>
                  </td>
                  {needs.map((need) => (
                    <td key={need.id} data-lit={lit === need.id || undefined}>
                      <span className="v3-cellhead">{need.label}</span>
                      {need.kind === 'safety' && advice}
                      {finds(need)}
                    </td>
                  ))}
                </tr>
                {openAt >= 0 && (
                  <tr className="v3-source">
                    <td colSpan={needs.length + 2}>
                      <V3Passage cite={all[openAt]!.cite} />
                    </td>
                  </tr>
                )}
              </tbody>
            )
          })}
        </table>
      </MonthScope>
      {(searchOnly || stream.phase === 'done') && (
        <p className="v3-note">
          <b>Not checked:</b> {answer.notChecked}
        </p>
      )}
    </V3Shell>
  )
}
