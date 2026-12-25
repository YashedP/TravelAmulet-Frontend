'use client'

import Link from 'next/link'
import { Fragment, useRef, useState, type ReactNode } from 'react'

import type {
  ApiAnswer,
  ApiCite,
  ApiNeed,
  ApiPlace,
  ApiRankedPlace,
} from '@/lib/api/travel-types'
import type { AnswerView } from '@/lib/api/travel'
import { sectionLabel } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'
import { useNarrow } from '@/lib/use-narrow'
import { cn } from '@/lib/utils'

import { AdvisoryText } from './advisory'
import { CiteLink } from './cite-link'
import { ClimateSource, PlaceClimate } from './climate'
import { Words } from './matches'
import { MonthRow, MonthScope } from './months'
import { useGlide, useRowOrder } from './order'
import type { OpenSource } from './source-panel'

/**
 * Places against what was asked. Wide, every criterion is a column and the
 * year is the last one. Narrow, the year stays with every place and one
 * criterion is shown at a time, for all places at once, so they can still be
 * compared without a long scroll.
 */
export function AnswerTable({
  answer,
  candidates,
  stage,
  month,
  setMonth,
  asked,
  need: chosen,
  setNeed,
  open,
  onOpen,
}: {
  answer: ApiAnswer
  /** What search found, when it stood here before the choice. */
  candidates?: readonly ApiRankedPlace[]
  stage: AnswerView['stage']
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
  const { needs, places, claims } = answer
  const weather = needs.find((need) => need.kind === 'weather')
  const columns = needs.filter((need) => need !== weather)
  const hasSafety = columns.some((need) => need.kind === 'safety')
  const shown = needs.some((need) => need.id === chosen)
    ? chosen
    : (columns[0] ?? weather)?.id
  // nothing more will be written, so an empty cell stays empty
  const done = stage === 'done'
  const checking = stage === 'checking'
  const [live] = useState(!done)
  const list = useRef<HTMLDivElement>(null)
  const { rows, dropped, waiting, leaving, settle } = useRowOrder(
    list,
    places,
    candidates,
    stage,
  )
  // the places were there to read, so none of them moves a second time
  const seen = live && candidates !== undefined
  // The claims come place by place, so once a later place has one, or nothing
  // more comes, all is there for this one. It is shown together: a row grows
  // once, and never above one that can be read already.
  const claimed = new Set(claims.map((claim) => claim.place_id))
  const reached = places.findLastIndex(({ place }) => claimed.has(place.id))
  const whole = new Set(
    places.filter((_, at) => done || at < reached).map(({ place }) => place.id),
  )
  // A place without a claim has nothing to compare. It leaves the table and is
  // only named below it.
  const bare = (id: string) =>
    claimed.size > 0 && whole.has(id) && !claimed.has(id)
  const compared = seen
    ? rows
    : rows.filter(({ entry }) => !bare(entry.place.id))
  const others = [
    ...(seen ? [] : places.filter(({ place }) => bare(place.id))),
    ...dropped,
  ]
  useGlide(list, compared.map(({ entry }) => entry.place.id).join(), seen)
  /** Its quote stands there until its own sentences do. */
  const quoted = (place: ApiPlace) =>
    seen && !(whole.has(place.id) && claimed.has(place.id))
  const pageOf = (place: ApiPlace) =>
    travelPaths.place(place.id, {
      answer: answer.id,
      month: month === null ? null : month + 1,
    })
  const credit = compared.find(({ entry }) => entry.place.climate)?.entry.place
    .climate

  const cited = (
    key: string,
    claim: string,
    cite: ApiCite,
    inYear: boolean,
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
            onOpen({ key, claim, cite, passage, from, keyboard, inYear })
          }
          tag={sectionLabel(passage.section).split(' / ').at(-1)}
        >
          {children}
        </CiteLink>
      </p>
    )
  }

  const finds = (place: ApiPlace, need: ApiNeed) => {
    if (!whole.has(place.id))
      return <Wait lines={need.kind === 'guide' ? 3 : 2} />
    const found = claims.flatMap((claim, index) =>
      claim.place_id === place.id && claim.need_id === need.id
        ? (cited(
            `claim-${index}`,
            claim.text,
            claim.cite,
            need.kind === 'weather',
            <>
              {claim.kind === 'caution' && <b>Careful: </b>}
              {claim.text}
            </>,
          ) ?? [])
        : [],
    )
    if (found.length) return found
    return need.kind === 'weather' ? null : (
      <p className="ta-find">We found nothing in the guide about this.</p>
    )
  }

  /** Narrow, the pressed button is the only sign of what a cell answers. */
  const label = (need: ApiNeed) =>
    narrow && <span className="sr-only">{need.label}: </span>

  return (
    <div ref={list}>
      <MonthScope month={month}>
        {waiting ? (
          <p className="ta-hint">
            <button
              type="button"
              className="ta-back"
              onClick={() => {
                settle()
                // the button leaves, so the focus goes to what it changed
                list.current
                  ?.querySelector('table')
                  ?.focus({ preventScroll: true })
              }}
            >
              Show in order of fit
            </button>
          </p>
        ) : (
          <p
            className="ta-hint"
            // its place is there before anything is underlined
            data-idle={places.length === 0 || checking || undefined}
          >
            Press an underlined sentence to see its source.
          </p>
        )}
        <div className="ta-bar">
          {needs.length > 1 && (
            <div
              className="ta-criteria"
              role="group"
              aria-label="Show for each"
            >
              {inTheirOrder(answer).map((need) => (
                <button
                  key={need.id}
                  type="button"
                  aria-pressed={need.id === shown}
                  // there is nothing to switch between yet
                  disabled={checking}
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
          data-live={live || undefined}
          // said again, because a table laid out as blocks can lose its meaning
          role="table"
          // the button that settles the order gives its focus to the table
          tabIndex={seen ? -1 : undefined}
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
          {compared.map(({ entry, rank }, index) => {
            const { place } = entry
            const words = quoted(place) && (
              <Words
                entry={entry}
                passages={answer.passages}
                note={
                  !checking && rank === null
                    ? 'No passage says that it fits.'
                    : undefined
                }
              />
            )
            const found = words
              ? columns.length > 0 && (
                  <td
                    key="words"
                    role="cell"
                    className="ta-need"
                    data-shown="true"
                    colSpan={narrow ? 1 : columns.length}
                  >
                    {words}
                  </td>
                )
              : columns.map((need) => (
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
                {words && columns.length === 0 && words}
                {weather && !words && (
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
              <tbody
                className="ta-group"
                role="rowgroup"
                key={place.id}
                data-place={place.id}
                data-leaving={(leaving && rank === null) || undefined}
              >
                <tr className="ta-row" role="row">
                  <th scope="row" role="rowheader">
                    <h2>
                      {rank !== null && `${seen ? rank : index + 1} `}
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
          {places.length === 0 && !done && (
            <WaitingRows columns={columns.length} narrow={narrow} />
          )}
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
    </div>
  )
}

/** The needs as the question names them, for the row of buttons. */
function inTheirOrder({ needs, phrases }: ApiAnswer) {
  const named = phrases.map((phrase) => phrase.need_id)
  const at = (need: ApiNeed) => {
    const index = named.indexOf(need.id)
    return index < 0 ? named.length : index
  }
  return needs.toSorted((a, b) => at(a) - at(b))
}

/** Words that have not come yet. */
export function Wait({ lines }: { lines: number }) {
  return (
    <div className="ta-waits" aria-hidden="true">
      {Array.from({ length: lines }, (_, line) => (
        <div className="ta-wait" key={line} />
      ))}
    </div>
  )
}

/** The rows before their places are known, as tall as rows usually are. */
function WaitingRows({
  columns,
  narrow,
}: {
  columns: number
  narrow: boolean
}) {
  const year = (
    <td className="ta-climate" key="year">
      <div className="ta-wait ta-wait-strip" />
    </td>
  )
  return Array.from({ length: 5 }, (_, row) => (
    <tbody className="ta-group" aria-hidden="true" key={row}>
      <tr className="ta-row">
        <th>
          <Wait lines={2} />
        </th>
        {narrow && year}
        {Array.from({ length: columns }, (_, column) => (
          <td
            className="ta-need"
            data-shown={column === 0 || undefined}
            key={column}
          >
            <Wait lines={3} />
          </td>
        ))}
        {!narrow && year}
      </tr>
    </tbody>
  ))
}
