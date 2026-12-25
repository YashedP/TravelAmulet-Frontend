'use client'

import { RouteError } from '@/components/route-state/route-error'

type AppErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export default function AppError({ retry }: AppErrorProps) {
  return (
    <RouteError
      surface="content"
      retry={retry}
      title="This page could not be loaded"
      description="Our server did not answer. It is usually back within a minute."
    />
  )
}
