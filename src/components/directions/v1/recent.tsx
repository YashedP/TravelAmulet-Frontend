import { recentChanges } from '@/fixtures/travel'
import { formatBytes, formatDay } from '@/lib/travel/format'

export function V1Recent() {
  const first = recentChanges[0]
  if (!first) return null
  return (
    <section className="v1-recent" aria-labelledby="v1-recent">
      <h2 className="v1-title" id="v1-recent">
        Recently changed places
      </h2>
      <p>Edits to the travel guide on {formatDay(first.at)}, newest first.</p>
      <ol>
        {recentChanges.map((change) => (
          <li key={change.url}>
            <a href={change.url}>{change.article}</a>
            <p>{change.note}</p>
            <p>{formatBytes(change.bytes)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
