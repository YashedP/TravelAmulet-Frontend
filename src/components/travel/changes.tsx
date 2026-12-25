'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import Link from 'next/link'

import { changesQueryOptions } from '@/lib/api/travel'
import type { ApiChange, ApiChangeList } from '@/lib/api/travel-types'
import { formatBytes, formatDay, formatTime } from '@/lib/travel/format'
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
          <th scope="col">Time</th>
        </tr>
      </thead>
      <tbody>
        {items.map((change) => {
          const note = changeNote(change)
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
              <td>
                {note && `${note}. `}
                <a href={change.url}>
                  See the change
                  <span className="sr-only"> of {change.article}</span>
                </a>
              </td>
              <td>{formatTime(change.edited_at)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** The home page's short list. */
export function RecentChanges({ items }: { items: readonly ApiChange[] }) {
  const newest = items[0]
  if (!newest) return null
  return (
    <section className="ta-recent">
      <h2 className="ta-h">Recently changed places</h2>
      <p>
        Edits to the travel guide usually reach our search within seconds. The
        newest is from {formatDay(newest.edited_at)}.{' '}
        <Link href={travelPaths.changes}>See more recent changes</Link>
      </p>
      <ChangesTable items={items} />
    </section>
  )
}

/** The page of its own, a table for each day. */
export function ChangesPage({ first }: { first: ApiChangeList }) {
  const changes = useInfiniteQuery(changesQueryOptions(first))
  const items = changes.data.pages.flatMap((page) => page.items)
  const days = Map.groupBy(items, (change) => formatDay(change.edited_at))
  const newest = items[0]
  const since = changes.data.pages[0]?.complete_since
  // the first day with edits from before that moment
  const partial = since && items.find(({ edited_at }) => edited_at < since)
  const partialDay = partial && formatDay(partial.edited_at)
  return (
    <>
      <h1 className="ta-question">Recently changed places</h1>
      <p className="ta-lead">
        {newest
          ? `${since ? `Every edit to a travel guide article since ${formatDay(since)}, ${formatTime(since)}` : 'Edits to the travel guide’s articles'}, newest first. Each one is listed once our search knows it, usually within seconds. The newest is from ${formatDay(newest.edited_at)}.`
          : 'There are no edits to show yet.'}
      </p>
      {[...days].map(([day, edits]) => (
        <section className="ta-recent" key={day}>
          <h2 className="ta-h">{day}</h2>
          {since && day === partialDay && (
            <p>
              Before {formatDay(since)}, {formatTime(since)}, this list shows
              only some of the edits.
            </p>
          )}
          <ChangesTable items={edits} />
        </section>
      ))}
      {changes.hasNextPage && (
        <p className="ta-actions">
          <button
            type="button"
            className="ta-button"
            disabled={changes.isFetchingNextPage}
            onClick={() => void changes.fetchNextPage()}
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
