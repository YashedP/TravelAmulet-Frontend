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
      title="Authentication page could not load"
      description="The session check did not complete. Try again when the backend is available."
    />
  )
}
