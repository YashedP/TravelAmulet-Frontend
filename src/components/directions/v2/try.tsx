import Link from 'next/link'

import { allAnswers } from '@/fixtures/travel'
import { travelPaths } from '@/lib/travel/routes'

export function V2Try({ title }: { title: string }) {
  return (
    <section className="v2-try">
      <h2 className="v2-h">{title}</h2>
      <ul>
        {allAnswers.map((answer) => (
          <li key={answer.id}>
            <Link href={travelPaths.answer('2', answer.id, 'streaming')}>
              {answer.question}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
