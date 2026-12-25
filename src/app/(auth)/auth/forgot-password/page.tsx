import { ForgotPasswordPageView } from '@/components/auth/forgot-password-page-view'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { EmailSignIn } from '@/components/auth/email-sign-in'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Forgot password',
  description: 'Request a password reset code.',
  path: frontendPaths.authForgotPassword,
})

export default function ForgotPasswordPage() {
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      <EmailSignIn>
        <ForgotPasswordPageView />
      </EmailSignIn>
    </SessionBoundary>
  )
}
