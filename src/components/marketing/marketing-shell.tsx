'use client'

import type { ReactNode } from 'react'

import { useSessionQuery } from '@/lib/api/session'

import { PublicFooter } from './public-footer'
import { PublicNavbar } from './public-navbar'

type MarketingShellProps = {
  children: ReactNode
}

export function MarketingShell({ children }: MarketingShellProps) {
  const { data: session } = useSessionQuery()

  return (
    <div className="pub">
      <PublicNavbar
        appName={session?.public_config.app_name}
        isAuthenticated={session?.authenticated === true}
        requiresOnboarding={session?.requires_onboarding === true}
      />
      {children}
      <PublicFooter />
    </div>
  )
}
