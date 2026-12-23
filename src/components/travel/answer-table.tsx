'use client'

import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import {
  getPassage,
  getPlace,
  type Answer,
  type Citation,
  type Need,
} from '@/fixtures/travel'
import {
  climateLine,
  excerpt,
  matchesFor,
  monthLabel,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'
import { cn } from '@/lib/utils'

import { AdvisoryText } from './advisory'
import { CiteLink } from './cite-link'
import { MonthScope, MonthStepper, YearStrip } from './months'
import type { OpenSource } from './source-panel'

/** The one column of an answer that search made without the model. */
const passagesColumn: Need = {
  id: 'passages',
  label: 'What the guide says',
  kind: 'guide',
}

/**
 * Places against what was asked. Wide, every criterion is a column and the
 * year is the last one. Narrow, the year stays with every place and one
 * criterion is shown at a time, for all places at once, so they can still be
 * compared without a long scroll.
 */
export function AnswerTable({
  answer,
  searchOnly,
  written,
  month,
  setMonth,
  need: chosen,
  setNeed,
  open,
  onOpen,
}: {
  answer: Answer
  searchOnly: boolean
  /** Claims written so far, counted across all places. */
  written: number
  month: number | null
  setMonth: (month: number) => void
  need: string | null
  setNeed: (need: string) => void
  open: string | null
  onOpen: (source: OpenSource) => void
}) {
  // without the model nothing has been read out of the question
  const needs: readonly Need[] = searchOnly ? [passagesColumn] : answer.needs
  const weather = needs.find((need) => need.kind === 'weather')
  const columns = needs.filter((need) => need !== weather)
  const hasSafety = columns.some((need) => need.kind === 'safety')
  const shown = needs.some((need) => need.id === chosen)
    ? chosen
    : columns[0]?.id
  const starts = answer.places.map((_, index) =>
    answer.places
      .slice(0, index)
      .reduce((sum, e) => sum + e.claims.length + (e.caution ? 1 : 0), 0),
  )

  const cited = (
    key: string,
    claim: string,
    cite: Citation,
    children: ReactNode,
  ) => (
    <p className="ta-find" key={key}>
      <CiteLink
        className="ta-claim"
        cite={cite}
        active={open === key}
        onPick={() => onOpen({ key, claim, cite })}
      >
        {children}{' '}
        <span className="ta-chip">{getPassage(cite.passage).section}</span>
      </CiteLink>
    </p>
  )

  return (
    <MonthScope month={month}>
      <div className="ta-bar">
        {needs.length > 1 && (
          <div className="ta-criteria" role="group" aria-label="Show for each">
            {[...columns, ...(weather ? [weather] : [])].map((need) => (
              <button
                key={need.id}
                type="button"
                aria-pressed={need.id === shown}
                onClick={() => setNeed(need.id)}
              >
                {need.label}
              </button>
            ))}
          </div>
        )}
        <div className="ta-bar-month">
          <span>Daytime high, °F</span>
          <MonthStepper month={month} setMonth={setMonth} />
        </div>
      </div>
      <table className={cn('ta-table', columns.length === 1 && 'ta-single')}>
        <colgroup>
          <col className="ta-col-place" />
          {columns.map((need) => (
            <col key={need.id} />
          ))}
          <col className="ta-col-year" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Place</th>
            {columns.map((need) => (
              <th
                scope="col"
                key={need.id}
                id={`need-${need.id}`}
                data-lit={chosen === need.id || undefined}
              >
                {need.label}
              </th>
            ))}
            <th
              scope="col"
              id={weather && `need-${weather.id}`}
              data-lit={(weather && chosen === weather.id) || undefined}
            >
              <div className="ta-year-head">
                Daytime high, °F
                <MonthStepper month={month} setMonth={setMonth} />
              </div>
            </th>
          </tr>
        </thead>
        {answer.places.map((entry, index) => {
          const place = getPlace(entry.place)
          const all = entry.caution
            ? [...entry.claims, entry.caution]
            : entry.claims
          const count = written - starts[index]!
          const finds = (need: Need) => {
            if (searchOnly)
              return matchesFor(answer, place.slug).map((cite, at) =>
                cited(
                  `${place.slug}-match-${at}`,
                  'It matches your question.',
                  cite,
                  excerpt(getPassage(cite.passage).text, cite.quote),
                ),
              )
            const mine = all
              .map((claim, at) => ({ claim, at }))
              .filter(({ claim, at }) => claim.need === need.id && at < count)
            if (mine.length)
              return mine.map(({ claim, at }) =>
                cited(
                  `${place.slug}-${at}`,
                  claim.text,
                  claim.cite,
                  <>
                    {claim === entry.caution && <b>Careful: </b>}
                    {claim.text}
                  </>,
                ),
              )
            if (count < all.length)
              return <div className="ta-wait" aria-hidden="true" />
            return need.kind === 'weather' ? null : (
              <p className="ta-find">No passage found.</p>
            )
          }
          return (
            <tbody className="ta-group" key={place.slug}>
              <tr className="ta-row">
                <th scope="row">
                  <h2>
                    {index + 1}{' '}
                    <Link href={travelPaths.place(place.slug, answer.id)}>
                      {place.name}
                    </Link>
                  </h2>
                  <p className="ta-where">
                    {place.region && (
                      <span>
                        {place.region}, {place.country}
                      </span>
                    )}
                    {place.advisory && (
                      <a className="ta-level" href={place.advisory.url}>
                        US advisory: level {place.advisory.level}
                      </a>
                    )}
                  </p>
                  {!hasSafety && (
                    <p className="ta-advice">
                      <AdvisoryText place={place} />
                    </p>
                  )}
                </th>
                {columns.map((need) => (
                  <td
                    key={need.id}
                    className="ta-need"
                    data-shown={need.id === shown || undefined}
                    data-lit={chosen === need.id || undefined}
                  >
                    {need.kind === 'safety' && (
                      <p className="ta-find">
                        <AdvisoryText place={place} />
                      </p>
                    )}
                    {finds(need)}
                  </td>
                ))}
                <td
                  className="ta-climate"
                  data-lit={(weather && chosen === weather.id) || undefined}
                >
                  {place.climate ? (
                    <Fragment>
                      <YearStrip
                        climate={place.climate}
                        month={month}
                        setMonth={setMonth}
                      />
                      <p className="ta-under">
                        <b>
                          {monthLabel(month)}
                          {place.climate.at && ` at ${place.climate.at}`}:
                        </b>{' '}
                        {climateLine(place.climate, month)}
                      </p>
                    </Fragment>
                  ) : (
                    <p>No climate data for this place.</p>
                  )}
                  {weather && (
                    <div
                      className="ta-need"
                      data-shown={weather.id === shown || undefined}
                    >
                      {finds(weather)}
                    </div>
                  )}
                </td>
              </tr>
            </tbody>
          )
        })}
      </table>
    </MonthScope>
  )
}
