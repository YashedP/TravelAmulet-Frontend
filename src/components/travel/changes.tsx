import Link from 'next/link'

import { changes, type RecentChange } from '@/fixtures/travel'
import { formatBytes, formatDay, formatTime } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

function ChangesTable({ items }: { items: readonly RecentChange[] }) {
  return (
    <table>
      <thead className="sr-only">
        <tr>
          <th scope="col">Place</th>
          <th scope="col">Change</th>
          <th scope="col">Size</th>
          <th scope="col">Time</th>
        </tr>
      </thead>
      <tbody>
        {items.map((change) => (
          <tr key={change.url}>
            <th scope="row">
              <a href={change.url}>{change.article}</a>
            </th>
            <td>
              {change.note ??
                (change.section
                  ? `${change.section} section edited`
                  : 'Edited')}
            </td>
            <td>{formatBytes(change.bytes)}</td>
            <td>{formatTime(change.at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The home page's short list. */
export function RecentChanges() {
  const newest = changes[0]
  if (!newest) return null
  return (
    <section className="ta-recent">
      <h2 className="ta-h">Recently changed places</h2>
      <p>
        Edits to the travel guide on {formatDay(newest.at)}.{' '}
        <Link href={travelPaths.changes}>See all recent changes</Link>
      </p>
      <ChangesTable items={changes.slice(0, 5)} />
    </section>
  )
}

/** The page of its own, a table for each day. */
export function ChangesPage({
  items = changes,
}: {
  items?: readonly RecentChange[]
}) {
  const days = Map.groupBy(items, (change) => formatDay(change.at))
  return (
    <>
      <h1 className="ta-question">Recently changed places</h1>
      <p className="ta-lead">
        Edits to the travel guide as they happen. Answers use the newest text.
      </p>
      {items.length === 0 && <p className="ta-note">No edits yet today.</p>}
      {[...days].map(([day, edits]) => (
        <section className="ta-recent" key={day}>
          <h2 className="ta-h">{day}</h2>
          <ChangesTable items={edits} />
        </section>
      ))}
    </>
  )
}
