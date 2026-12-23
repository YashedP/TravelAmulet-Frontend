import { allAnswers } from '@/fixtures/travel'

import { Ask } from './ask'
import { RecentChanges } from './changes'
import { Questions } from './questions'
import { Warmest } from './warmest'

export function Home() {
  const example = allAnswers[0]!
  return (
    <>
      <div className="ta-home">
        <div>
          <h1>Ask in plain English where to go.</h1>
          <p className="ta-sub">
            Get a few specific places, with reasons you can check and sources
            you can click.
          </p>
          <Ask placeholder={example.question} />
          <Questions title="Try one of these" />
        </div>
        <Warmest start={example.month ?? 0} />
      </div>
      <RecentChanges />
    </>
  )
}
