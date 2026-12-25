'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'

import { frontendPaths } from '@/config/paths'
import { changesQueryOptions } from '@/lib/api/travel'
import type { ApiChange, ApiChangeList } from '@/lib/api/travel-types'
import {
  botEdits,
  firstChanges,
  formatDelay,
  isBot,
  isFast,
  searchDelay,
} from '@/lib/travel/changes'
import {
  formatBytes,
  formatClock,
  formatDay,
  formatTime,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

/**
 * What the edit did, as far as the API knows it. The note is a stranger's
 * plain text, and is sometimes withheld. Moves and restores have neither.
 */
function changeNote({ note, section, bytes }: ApiChange) {
  const what = note ?? (section && `${section} section edited`)
  return [what?.replace(/\.$/, ''), bytes !== null && formatBytes(bytes)]
    .filter(Boolean)
    .join(', ')
}

function ChangesTable({ items }: { items: readonly ApiChange[] }) {
  return (
    <table>
      <thead className="sr-only">
        <tr>
          <th scope="col">Place</th>
          <th scope="col">Change</th>
          <th scope="col">Time in UTC</th>
          <th scope="col">In search</th>
          <th scope="col">Link</th>
        </tr>
      </thead>
      <tbody>
        {items.map((change) => {
          const note = changeNote(change)
          const delay = searchDelay(change)
          return (
            <tr key={change.id}>
              <th scope="row">
                {change.place_id ? (
                  <Link
                    prefetch={false}
                    href={travelPaths.place(change.place_id)}
                  >
                    {change.article}
                  </Link>
                ) : (
                  change.article
                )}
              </th>
              <td>{note}</td>
              <td>
                <time dateTime={change.edited_at}>
                  {formatClock(change.edited_at)}
                </time>
              </td>
              <td>
                {delay !== null && (
                  <>
                    <span className="ta-in-search">In search </span>
                    {formatDelay(delay)} later
                  </>
                )}
              </td>
              <td>
                <a href={change.url}>
                  See the change
                  <span className="sr-only"> of {change.article}</span>
                </a>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/**
 * The edits of a day. Those of a bot are one row that opens, below what people
 * did: they come every few minutes and all say the same.
 */
function Edits({ items }: { items: readonly ApiChange[] }) {
  const people = items.filter((change) => !isBot(change))
  const bots = items.filter(isBot)
  return (
    <>
      {people.length > 0 && <ChangesTable items={people} />}
      {bots.length > 0 && (
        <details className="ta-bots">
          <summary>{botEdits(bots)}</summary>
          <ChangesTable items={bots} />
        </details>
      )}
    </>
  )
}

/** The home page's short list, of edits by people. */
export function RecentChanges({ items }: { items: readonly ApiChange[] }) {
  const newest = items[0]
  if (!newest) return null
  return (
    <section className="ta-recent">
      <h2 className="ta-h">Recently changed places</h2>
      <p>
        Edits to the travel guide usually reach our search within seconds. The
        newest is from {formatDay(newest.edited_at)}, times in UTC.{' '}
        <Link href={travelPaths.changes}>See more recent changes</Link>
      </p>
      <ChangesTable items={items} />
    </section>
  )
}

/** `Newest: Baku, edited 5:34 AM UTC, in search 11 s later.` */
function Newest({ change }: { change: ApiChange }) {
  const delay = searchDelay(change)
  return (
    <>
      Newest: <b>{change.article}</b>, edited {formatTime(change.edited_at)}
      {delay !== null && (
        <>
          , in search <b>{formatDelay(delay)} later</b>
        </>
      )}
      .
    </>
  )
}

const rowsAtOnce = 20

/** The page of its own: how fast an edit is in search, then a table for each day. */
export function ChangesPage({ first }: { first: ApiChangeList }) {
  const changes = useInfiniteQuery(changesQueryOptions(first))
  const [rows, setRows] = useState(rowsAtOnce)
  const all = changes.data.pages.flatMap((page) => page.items)
  const items = firstChanges(all, rows)
  const days = new Map<string, ApiChange[]>()
  for (const change of items) {
    const day = formatDay(change.edited_at)
    days.set(day, [...(days.get(day) ?? []), change])
  }
  const newest = all[0]
  const since = changes.data.pages[0]?.complete_since
  // the first day with edits from before that moment
  const partial = since && items.find(({ edited_at }) => edited_at < since)
  const partialDay = partial && formatDay(partial.edited_at)
  return (
    <>
      <h1 className="ta-question">
        {newest && isFast(newest)
          ? 'Edits become searchable in seconds'
          : 'Recent changes'}
      </h1>
      {newest ? (
        <>
          <p className="ta-lead">
            <Newest change={newest} />
          </p>
          {/* from docs/live-updates.md of the backend: change both together */}
          <p className="ta-measured-note">
            Measured on December 23 and 24: half within 7{'\u00a0'}s, 95% within
            16{'\u00a0'}s.{' '}
            <Link href={frontendPaths.how} className="whitespace-nowrap">
              How it works
            </Link>
          </p>
        </>
      ) : (
        <p className="ta-lead">There are no edits to show yet.</p>
      )}
      {[...days].map(([day, edits]) => (
        <section className="ta-recent" key={day}>
          <div className="ta-day">
            <h2 className="ta-h">{day}</h2>
            <span>Times in UTC</span>
          </div>
          {since && day === partialDay && (
            <p>
              Before {formatDay(since)}, {formatTime(since)}, this list shows
              only some of the edits.
            </p>
          )}
          <Edits items={edits} />
        </section>
      ))}
      {newest && since && (
        <p className="ta-after-list">
          Every edit to a travel guide article since {formatDay(since)},{' '}
          {formatTime(since)}, is listed.
        </p>
      )}
      {(items.length < all.length || changes.hasNextPage) && (
        <p className="ta-actions">
          <button
            type="button"
            className="ta-button"
            disabled={changes.isFetchingNextPage}
            onClick={() => {
              // from what is shown, so that a second try asks for no more
              const wanted =
                items.filter((change) => !isBot(change)).length + rowsAtOnce
              setRows(wanted)
              if (
                changes.hasNextPage &&
                firstChanges(all, wanted).length === all.length
              )
                void changes.fetchNextPage()
            }}
          >
            {changes.isFetchingNextPage ? 'Loading' : 'Show older changes'}
          </button>
          {changes.isFetchNextPageError && (
            <span role="alert">They could not be loaded. Try again.</span>
          )}
        </p>
      )}
    </>
  )
}
