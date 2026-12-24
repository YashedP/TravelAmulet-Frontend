import { PasswordPageView } from '@/components/auth/password-page-view'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { EmailSignIn } from '@/components/auth/email-sign-in'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Password Sign In',
  description: 'Sign in to the frontend boilerplate with your password.',
  path: frontendPaths.authPassword,
})

export default function PasswordPage() {
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      <EmailSignIn>
        <PasswordPageView />
      </EmailSignIn>
    </SessionBoundary>
  )
}
