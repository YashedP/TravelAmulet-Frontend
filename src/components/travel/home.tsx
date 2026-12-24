import Link from 'next/link'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import type { ApiChange, ApiFeaturedPlace } from '@/lib/api/travel-types'
import { exampleQuestions } from '@/lib/travel/questions'
import { cn } from '@/lib/utils'

import { Ask } from './ask'
import { RecentChanges } from './changes'
import { Questions } from './questions'
import { Warmest } from './warmest'

/** Either list may be empty when the API is away: asking stands on its own. */
export function Home({
  places,
  changes,
  month,
}: {
  places: readonly ApiFeaturedPlace[]
  changes: readonly ApiChange[]
  /** The month the year starts at, 0 is January. */
  month: number
}) {
  return (
    <>
      <div className={cn('ta-home', places.length === 0 && 'ta-home-plain')}>
        <div>
          <h1>Ask in plain English where to go.</h1>
          <p className="ta-sub">
            Get a few specific places, with reasons you can check and sources
            you can click.
          </p>
          <Ask placeholder={exampleQuestions[0]} />
          {!siteConfig.writtenAnswers && (
            <p className="ta-today">
              Today you get the travel guide’s own passages. Written answers are
              not switched on yet.{' '}
              <Link href={frontendPaths.how}>How it works</Link>
            </p>
          )}
          <Questions title="Try one of these" />
        </div>
        {places.length > 0 && <Warmest places={places} start={month} />}
      </div>
      <RecentChanges items={changes} />
    </>
  )
}
