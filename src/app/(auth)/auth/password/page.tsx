import { connection } from 'next/server'

import { PasswordPageView } from '@/components/auth/password-page-view'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { SignInClosed } from '@/components/auth/sign-in-closed'
import { frontendPaths } from '@/config/paths'
import { serverConfig } from '@/config/server'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Password Sign In',
  description: 'Sign in to the frontend boilerplate with your password.',
  path: frontendPaths.authPassword,
})

export default async function PasswordPage() {
  // the setting belongs to the running server, not to the build
  await connection()
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      {serverConfig.emailSignIn ? <PasswordPageView /> : <SignInClosed />}
    </SessionBoundary>
  )
}
