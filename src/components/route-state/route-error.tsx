'use client'

import { RouteFrame } from './route-frame'

type RouteErrorProps = {
  retry: () => void
  title?: string
  description?: string
  /** Inside a layout the frame is there already. */
  surface?: 'content'
}

export function RouteError({
  retry,
  title = 'This page could not be loaded',
  description = 'Something went wrong on our side. Try again.',
  surface,
}: RouteErrorProps) {
  const error = (
    <div role="alert">
      <h1 className="ta-question">{title}</h1>
      <p className="ta-lead">{description}</p>
      <p className="ta-actions">
        <button type="button" className="ta-button" onClick={retry}>
          Try again
        </button>
      </p>
    </div>
  )
  return surface === 'content' ? error : <RouteFrame>{error}</RouteFrame>
}
