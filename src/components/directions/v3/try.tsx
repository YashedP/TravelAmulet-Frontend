import Link from 'next/link'

import { allAnswers } from '@/fixtures/travel'
import { travelPaths } from '@/lib/travel/routes'

export function V3Try({ title }: { title: string }) {
  return (
    <section className="v3-try">
      <h2 className="v3-h">{title}</h2>
      <ul>
        {allAnswers.map((answer) => (
          <li key={answer.id}>
            <Link href={travelPaths.answer('3', answer.id, 'streaming')}>
              {answer.question}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
