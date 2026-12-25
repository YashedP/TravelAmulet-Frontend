'use client'

import { RouteError } from '@/components/route-state/route-error'

type AuthErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export default function AuthError({ retry }: AuthErrorProps) {
  return (
    <RouteError
      retry={retry}
      title="This page could not be loaded"
      description="Our server did not answer. It is usually back within a minute."
    />
  )
}
