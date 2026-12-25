import { AuthShell } from '@/components/auth/auth-shell'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'
import { SessionBoundary } from '@/components/auth/session-boundary'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Reset password',
  description: 'Choose a new password after verifying your reset code.',
  path: frontendPaths.authResetPassword,
})

export default function ResetPasswordPage() {
  return (
    <SessionBoundary mode="guest" loadingLabel="Checking session">
      <AuthShell title="Reset password" subtitle="Choose a new password">
        <ResetPasswordForm />
      </AuthShell>
    </SessionBoundary>
  )
}
