import Link from 'next/link'

import { allAnswers } from '@/fixtures/travel'
import { travelPaths } from '@/lib/travel/routes'

/** Questions that are known to have good sources. */
export function Questions({ title }: { title: string }) {
  return (
    <section className="ta-try">
      <h2 className="ta-h">{title}</h2>
      <ul>
        {allAnswers.map((answer) => (
          <li key={answer.id}>
            <Link href={travelPaths.answer(answer.id, 'streaming')}>
              {answer.question}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
