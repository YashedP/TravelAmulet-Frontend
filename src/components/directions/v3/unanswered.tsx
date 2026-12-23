import { V3Ask } from './ask'
import { V3Shell } from './shell'
import { V3Try } from './try'

export function V3Unanswered({ question }: { question: string }) {
  return (
    <V3Shell>
      <h1 className="v3-question">{question}</h1>
      <p className="v3-lead">
        <b>I don’t have good information on that.</b> No passage in the travel
        guide comes close enough to answer it, so I won’t guess.
      </p>
      <div className="v3-lone">
        <V3Ask placeholder="Ask about another place" />
        <V3Try title="Questions the guide can answer" />
      </div>
    </V3Shell>
  )
}
