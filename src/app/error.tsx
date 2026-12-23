'use client'

import { RouteError } from '@/components/route-state/route-error'

type ErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export default function Error({ retry }: ErrorProps) {
  return <RouteError retry={retry} />
}
