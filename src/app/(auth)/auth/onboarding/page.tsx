import { AuthShell } from '@/components/auth/auth-shell'
import { OnboardingForm } from '@/components/auth/onboarding-form'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'What should we call you?',
  description: 'Choose the name for your TravelAmulet account.',
  path: frontendPaths.authOnboarding,
})

export default function OnboardingPage() {
  return (
    <SessionBoundary mode="onboarding" loadingLabel="Checking session">
      <AuthShell title="What should we call you?">
        <OnboardingForm />
      </AuthShell>
    </SessionBoundary>
  )
}
