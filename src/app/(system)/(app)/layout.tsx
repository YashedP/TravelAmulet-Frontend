import type { ReactNode } from 'react'

import { AppShell } from '@/components/app/app-shell'
import { SessionBoundary } from '@/components/auth/session-boundary'

type AppLayoutProps = {
  children: ReactNode
}

export default function AppLayout({ children }: AppLayoutProps) {
  return (
    <SessionBoundary mode="protected" loadingLabel="Loading app">
      <AppShell>{children}</AppShell>
    </SessionBoundary>
  )
}
