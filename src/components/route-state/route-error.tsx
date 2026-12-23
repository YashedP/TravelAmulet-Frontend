'use client'

import { usePathname } from 'next/navigation'
import { TriangleAlert } from 'lucide-react'
import { AppPageHeader } from '@/components/app/app-page'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PublicRouteFrame, SessionRouteFrame } from './route-frame'
import { appRouteShape, routeStateClassName } from './route-shape'

type RouteErrorProps = {
  retry: () => void
  title?: string
  description?: string
  surface?: 'content'
}

export function RouteError({
  retry,
  title = 'Something went wrong',
  description = 'The page could not be loaded. Please try again.',
  surface,
}: RouteErrorProps) {
  const pathname = usePathname()
  const error = (
    <div className="blk bad">
      <EmptyState
        role="alert"
        icon={<TriangleAlert aria-hidden="true" />}
        title={title}
        description={description}
      >
        <Button type="button" onClick={retry}>
          Try again
        </Button>
      </EmptyState>
    </div>
  )
  if (
    surface === 'content' ||
    pathname === '/app' ||
    pathname?.startsWith('/app/')
  ) {
    const shape = appRouteShape(pathname)
    const content = (
      <div className={routeStateClassName(shape)}>
        <AppPageHeader title={shape.title} description={shape.description} />
        {error}
      </div>
    )
    return surface === 'content' ? (
      content
    ) : (
      <SessionRouteFrame>{content}</SessionRouteFrame>
    )
  }
  return <PublicRouteFrame>{error}</PublicRouteFrame>
}
