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
      title="App could not load"
      description="The protected session check did not complete. Try again when the backend is available."
    />
  )
}
