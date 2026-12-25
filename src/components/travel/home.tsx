import Link from 'next/link'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import type { ApiChange, ApiFeaturedPlace } from '@/lib/api/travel-types'
import type { Example } from '@/lib/travel/example'
import { cn } from '@/lib/utils'

import { Ask } from './ask'
import { RecentChanges } from './changes'
import { ExampleAnswer } from './example-answer'
import { Goodbye } from './goodbye'
import { Questions } from './questions'
import { Warmest } from './warmest'

/**
 * Everything beside the box may be missing when the API is away: asking stands
 * on its own. Without an example the year takes its place.
 */
export function Home({
  places,
  changes,
  example,
  month,
}: {
  places: readonly ApiFeaturedPlace[]
  changes: readonly ApiChange[]
  example: Example | null
  /** The month the year starts at, 0 is January. */
  month: number
}) {
  const year = places.length > 0 && <Warmest places={places} start={month} />
  return (
    <>
      <Goodbye />
      <div
        className={cn(
          'ta-home',
          example ? 'ta-home-example' : !year && 'ta-home-plain',
        )}
      >
        <div>
          <h1>Ask in plain English where to go.</h1>
          <p className="ta-sub">
            Get up to five places, each with the travel guide’s own words and a
            link to them.
          </p>
          <Ask />
          {!siteConfig.writtenAnswers && (
            <p className="ta-today">
              Written answers are not switched on yet.{' '}
              <Link href={frontendPaths.how} className="whitespace-nowrap">
                How it works
              </Link>
            </p>
          )}
          <Questions title="Try one of these" />
        </div>
        {example ? <ExampleAnswer example={example} start={month} /> : year}
      </div>
      {example && year}
      <RecentChanges items={changes} />
    </>
  )
}
