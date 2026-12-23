'use client'

import { RouteError } from '@/components/route-state/route-error'

type MarketingErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export default function MarketingError({ retry }: MarketingErrorProps) {
  return (
    <RouteError
      retry={retry}
      title="This page could not load"
      description="Refresh the page or try again in a moment."
    />
  )
}
