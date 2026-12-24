'use client'

import Link from 'next/link'

import { exampleQuestions } from '@/lib/travel/questions'
import { travelPaths } from '@/lib/travel/routes'

import { noteAsked } from './use-ask'

/** Questions that are known to have good sources. */
export function Questions({ title }: { title: string }) {
  return (
    <section className="ta-try">
      <h2 className="ta-h">{title}</h2>
      <ul>
        {exampleQuestions.map((question) => (
          <li key={question}>
            <Link
              prefetch={false}
              href={travelPaths.ask(question)}
              onNavigate={() => noteAsked(question)}
            >
              {question}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
