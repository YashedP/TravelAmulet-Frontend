'use client'

import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import type {
  ApiAnswer,
  ApiCite,
  ApiNeed,
  ApiPlace,
} from '@/lib/api/travel-types'
import { sectionLabel } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'
import { useNarrow } from '@/lib/use-narrow'
import { cn } from '@/lib/utils'

import { AdvisoryText } from './advisory'
import { CiteLink } from './cite-link'
import { ClimateSource, PlaceClimate } from './climate'
import { MonthRow, MonthScope } from './months'
import type { OpenSource } from './source-panel'

/**
 * Places against what was asked. Wide, every criterion is a column and the
 * year is the last one. Narrow, the year stays with every place and one
 * criterion is shown at a time, for all places at once, so they can still be
 * compared without a long scroll.
 */
export function AnswerTable({
  answer,
  done,
  month,
  setMonth,
  asked,
  need: chosen,
  setNeed,
  open,
  onOpen,
}: {
  answer: ApiAnswer
  /** Nothing more will be written, so an empty cell stays empty. */
  done: boolean
  month: number | null
  setMonth: (month: number | null) => void
  asked: number | null
  need: string | null
  setNeed: (need: string) => void
  open: string | null
  onOpen: (source: OpenSource) => void
}) {
  // The year stands before the needs on a narrow window and after them on a
  // wide one, in the page itself, so it is read in the order it is seen.
  const narrow = useNarrow()
  const { needs } = answer
  const weather = needs.find((need) => need.kind === 'weather')
  const columns = needs.filter((need) => need !== weather)
  const hasSafety = columns.some((need) => need.kind === 'safety')
  const shown = needs.some((need) => need.id === chosen)
    ? chosen
    : (columns[0] ?? weather)?.id
  // Once nothing more comes, a place without a claim has nothing to compare.
  // It leaves the table and is only named below it.
  const claimed = new Set(answer.claims.map((claim) => claim.place_id))
  const bare = (id: string) => done && claimed.size > 0 && !claimed.has(id)
  const compared = answer.places.filter(({ place }) => !bare(place.id))
  const others = answer.places.filter(({ place }) => bare(place.id))
  const pageOf = (place: ApiPlace) =>
    travelPaths.place(place.id, {
      answer: answer.id,
      month: month === null ? null : month + 1,
    })
  const credit = compared.find(({ place }) => place.climate)?.place.climate

  const cited = (
    key: string,
    claim: string,
    cite: ApiCite,
    children: ReactNode,
  ) => {
    const passage = answer.passages[cite.passage_id]
    // a claim whose source did not come with it cannot be checked
    if (!passage) return null
    return (
      <p className="ta-find" key={key}>
        <CiteLink
          href={passage.url}
          active={open === key}
          onPick={(from, keyboard) =>
            onOpen({ key, claim, cite, passage, from, keyboard })
          }
        >
          {children}{' '}
          <span className="ta-chip">
            {sectionLabel(passage.section).split(' / ').at(-1)}
          </span>
        </CiteLink>
      </p>
    )
  }

  const finds = (place: ApiPlace, need: ApiNeed) => {
    const found = answer.claims.flatMap((claim, index) =>
      claim.place_id === place.id && claim.need_id === need.id
        ? (cited(
            `claim-${index}`,
            claim.text,
            claim.cite,
            <>
              {claim.kind === 'caution' && <b>Careful: </b>}
              {claim.text}
            </>,
          ) ?? [])
        : [],
    )
    if (found.length) return found
    if (!done) return <div className="ta-wait" aria-hidden="true" />
    return need.kind === 'weather' ? null : (
      <p className="ta-find">We found nothing in the guide about this.</p>
    )
  }

  /** Narrow, the pressed button is the only sign of what a cell answers. */
  const label = (need: ApiNeed) =>
    narrow && <span className="sr-only">{need.label}: </span>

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
        <MonthRow month={month} setMonth={setMonth} asked={asked} />
      </div>
      <table
        className={cn('ta-table', columns.length === 1 && 'ta-single')}
        // said again, because a table laid out as blocks can lose its meaning
        role="table"
        aria-label="Places against what you asked for"
      >
        <colgroup>
          <col className="ta-col-place" />
          {columns.map((need) => (
            <col key={need.id} />
          ))}
          <col className="ta-col-year" />
        </colgroup>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              Place
            </th>
            {narrow && (
              <th scope="col" role="columnheader">
                Daytime high, °F
              </th>
            )}
            {columns
              .filter((need) => !narrow || need.id === shown)
              .map((need) => (
                <th
                  scope="col"
                  role="columnheader"
                  key={need.id}
                  id={`need-${need.id}`}
                  data-lit={chosen === need.id || undefined}
                >
                  {need.label}
                </th>
              ))}
            {!narrow && (
              <th
                scope="col"
                role="columnheader"
                id={weather && `need-${weather.id}`}
                data-lit={(weather && chosen === weather.id) || undefined}
              >
                <MonthRow month={month} setMonth={setMonth} asked={asked} />
              </th>
            )}
          </tr>
        </thead>
        {compared.map(({ place }, index) => {
          const found = columns.map((need) => (
            <td
              key={need.id}
              role="cell"
              className="ta-need"
              data-shown={need.id === shown || undefined}
              data-lit={chosen === need.id || undefined}
            >
              {label(need)}
              {need.kind === 'safety' && (
                <p className="ta-find">
                  <AdvisoryText place={place} />
                </p>
              )}
              {finds(place, need)}
            </td>
          ))
          const year = (
            <td
              key="year"
              role="cell"
              className="ta-climate"
              data-lit={(weather && chosen === weather.id) || undefined}
            >
              <PlaceClimate place={place} month={month} setMonth={setMonth} />
              {weather && (
                <div
                  className="ta-need"
                  data-shown={weather.id === shown || undefined}
                >
                  {label(weather)}
                  {finds(place, weather)}
                </div>
              )}
            </td>
          )
          return (
            <tbody className="ta-group" role="rowgroup" key={place.id}>
              <tr className="ta-row" role="row">
                <th scope="row" role="rowheader">
                  <h2>
                    {index + 1}{' '}
                    <Link prefetch={false} href={pageOf(place)}>
                      {place.name}
                    </Link>
                  </h2>
                  <p className="ta-where">
                    {place.region && (
                      <span>
                        {[place.region, place.country]
                          .filter(Boolean)
                          .join(', ')}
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
                {narrow && year}
                {found}
                {!narrow && year}
              </tr>
            </tbody>
          )
        })}
      </table>
      {others.length > 0 && (
        <p className="ta-note">
          <span>
            <b>Also found, but no passage says that they fit:</b>{' '}
            {others.map(({ place }, index) => (
              <Fragment key={place.id}>
                {index > 0 && ', '}
                <Link prefetch={false} href={pageOf(place)}>
                  {place.name}
                </Link>
              </Fragment>
            ))}
          </span>
        </p>
      )}
      {credit && <ClimateSource climate={credit} />}
    </MonthScope>
  )
}
