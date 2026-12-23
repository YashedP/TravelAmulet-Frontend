import { allAnswers, recentChanges } from '@/fixtures/travel'
import { formatBytes, formatDay } from '@/lib/travel/format'

import { V3Ask } from './ask'
import { V3Shell } from './shell'
import { V3Try } from './try'
import { V3Warmest } from './warmest'

export function V3Home() {
  const example = allAnswers[0]!
  const first = recentChanges[0]
  return (
    <V3Shell home>
      <div className="v3-home">
        <div>
          <h1>Ask in plain English where to go.</h1>
          <p className="v3-sub">
            Get a few specific places, with reasons you can check and sources
            you can click.
          </p>
          <V3Ask placeholder={example.question} />
          <V3Try title="Try one of these" />
        </div>
        <V3Warmest start={example.month} />
      </div>
      <section className="v3-recent">
        <h2 className="v3-h">Recently changed places</h2>
        {first && <p>Edits to the travel guide on {formatDay(first.at)}.</p>}
        <table>
          <tbody>
            {recentChanges.map((change) => (
              <tr key={change.url}>
                <th scope="row">
                  <a href={change.url}>{change.article}</a>
                </th>
                <td>{change.note}</td>
                <td>{formatBytes(change.bytes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </V3Shell>
  )
}
