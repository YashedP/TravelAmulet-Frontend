'use client'

import type { ReactNode } from 'react'

import { Shell } from '@/components/travel/shell'
import { useSessionQuery } from '@/lib/api/session'

/** The site's frame around the signed-in pages, once the session is known. */
export function AppShell({ children }: { children: ReactNode }) {
  const { data: session } = useSessionQuery()
  if (!session?.authenticated || session.requires_onboarding) return null
  return <Shell>{children}</Shell>
}
