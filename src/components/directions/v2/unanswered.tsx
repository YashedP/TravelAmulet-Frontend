import { V2Ask } from './ask'
import { V2Map, type Pin } from './map'
import { V2Shell } from './shell'
import { V2Try } from './try'

const noPins: Pin[] = []

export function V2Unanswered({ question }: { question: string }) {
  return (
    <V2Shell map={<V2Map whole pins={noPins} selected={null} />}>
      <div className="v2-answer">
        <h1 className="v2-title">{question}</h1>
        <p className="v2-lead">
          <b>I don’t have good information on that.</b> No passage in the travel
          guide comes close enough to answer it, so I won’t guess, and the map
          stays empty.
        </p>
        <V2Ask placeholder="Ask about another place" />
        <V2Try title="Questions the guide can answer" />
      </div>
    </V2Shell>
  )
}
