import { AuthPageView } from '@/components/auth/auth-page-view'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { EmailSignIn } from '@/components/auth/email-sign-in'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Sign In',
  description: 'Sign in or create your TravelAmulet account.',
  path: frontendPaths.auth,
})

export default function AuthPage() {
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      <EmailSignIn>
        <AuthPageView />
      </EmailSignIn>
    </SessionBoundary>
  )
}
