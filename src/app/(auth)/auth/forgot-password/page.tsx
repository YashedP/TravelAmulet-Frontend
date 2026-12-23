import { connection } from 'next/server'

import { ForgotPasswordPageView } from '@/components/auth/forgot-password-page-view'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { SignInClosed } from '@/components/auth/sign-in-closed'
import { frontendPaths } from '@/config/paths'
import { serverConfig } from '@/config/server'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Forgot Password',
  description: 'Request a password reset code.',
  path: frontendPaths.authForgotPassword,
})

export default async function ForgotPasswordPage() {
  // the setting belongs to the running server, not to the build
  await connection()
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      {serverConfig.emailSignIn ? <ForgotPasswordPageView /> : <SignInClosed />}
    </SessionBoundary>
  )
}
