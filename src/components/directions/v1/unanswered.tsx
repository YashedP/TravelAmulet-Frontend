import Link from 'next/link'

import { allAnswers } from '@/fixtures/travel'
import { travelPaths } from '@/lib/travel/routes'

import { V1Ask } from './ask'
import { V1Shell } from './shell'

export function V1Unanswered({ question }: { question: string }) {
  return (
    <V1Shell>
      <h1 className="v1-title v1-question">{question}</h1>
      <div className="v1-answer">
        <div>
          <p className="v1-lead">
            <b>I don’t have good information on that.</b> No passage in the
            travel guide comes close enough to answer it, so I won’t guess.
          </p>
          <section className="v1-try" aria-labelledby="v1-other">
            <h2 className="v1-h" id="v1-other">
              Questions the guide can answer
            </h2>
            <ul>
              {allAnswers.map((answer) => (
                <li key={answer.id}>
                  <Link href={travelPaths.answer('1', answer.id, 'streaming')}>
                    {answer.question}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="v1-again">
          <V1Ask placeholder="Ask about another place" />
        </div>
      </div>
    </V1Shell>
  )
}
