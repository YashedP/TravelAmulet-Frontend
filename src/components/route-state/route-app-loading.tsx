'use client'

import { usePathname } from 'next/navigation'

import { AppPageHeader } from '@/components/app/app-page'

import { appRouteShape, routeStateClassName } from './route-shape'

/**
 * "Loading app" in front of the page at this address: the page's header at the page's width, so the title does not move when the page and its own loading layout arrive.
 */
export function AppRouteLoading() {
  const shape = appRouteShape(usePathname())
  return (
    <section
      data-app-page-width={shape.width}
      className={routeStateClassName(shape)}
      aria-busy="true"
      aria-label="Loading app"
    >
      {shape.kind !== 'item' ? (
        <AppPageHeader title={shape.title} description={shape.description} />
      ) : null}
    </section>
  )
}
