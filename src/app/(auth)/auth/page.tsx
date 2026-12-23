import { connection } from 'next/server'

import { AuthPageView } from '@/components/auth/auth-page-view'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { SignInClosed } from '@/components/auth/sign-in-closed'
import { frontendPaths } from '@/config/paths'
import { serverConfig } from '@/config/server'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Sign In',
  description: 'Sign in or create your TravelAmulet account.',
  path: frontendPaths.auth,
})

export default async function AuthPage() {
  // the setting belongs to the running server, not to the build
  await connection()
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      {serverConfig.emailSignIn ? <AuthPageView /> : <SignInClosed />}
    </SessionBoundary>
  )
}
