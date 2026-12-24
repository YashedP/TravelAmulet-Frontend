'use client'

import type { ReactNode } from 'react'

import { SignInClosed } from '@/components/auth/sign-in-closed'
import { useSessionQuery } from '@/lib/api/session'

/**
 * Shows a form that needs email only when the API can send it. A code that
 * never arrives is worse than no form.
 */
export function EmailSignIn({ children }: { children: ReactNode }) {
  const { data: session } = useSessionQuery()
  if (!session) return null
  return session.public_config.email_enabled ? children : <SignInClosed />
}
