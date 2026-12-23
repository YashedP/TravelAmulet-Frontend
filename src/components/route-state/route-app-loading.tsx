'use client'

import { usePathname } from 'next/navigation'

import { AppPageHeader } from '@/components/app/app-page'
import { TripsLoading } from '@/components/travel/trips'

import { appRouteShape, routeStateClassName } from './route-shape'

/** "Loading app" in front of the page at this address, with that page's title where it will stand. */
export function AppRouteLoading() {
  const shape = appRouteShape(usePathname())
  if (shape.kind === 'trips')
    return (
      <section aria-busy="true" aria-label="Loading app">
        <h1 className="ta-question">{shape.title}</h1>
        <TripsLoading />
      </section>
    )
  return (
    <section
      data-app-page-width={shape.width}
      className={routeStateClassName(shape)}
      aria-busy="true"
      aria-label="Loading app"
    >
      <AppPageHeader title={shape.title} description={null} />
    </section>
  )
}
