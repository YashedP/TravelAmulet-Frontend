import { RecentAuthCompleteState } from '@/components/auth/recent-auth-complete-state'
import { AuthShell } from '@/components/auth/auth-shell'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'
import { firstQueryValue } from '@/lib/url/search-params'

type RecentAuthCompletePageProps = {
  searchParams: Promise<{
    recent_auth?: string | string[]
    recent_auth_error?: string | string[]
  }>
}

export const metadata = buildPageMetadata({
  title: 'Completing Identity Confirmation',
  description: 'Finishing identity confirmation.',
  path: frontendPaths.authRecentComplete,
})

export default async function RecentAuthCompletePage({
  searchParams,
}: RecentAuthCompletePageProps) {
  const query = await searchParams
  const recentAuth = firstQueryValue(query.recent_auth)
  const recentAuthError = firstQueryValue(query.recent_auth_error)

  return (
    <AuthShell
      title={
        recentAuthError
          ? 'We could not confirm that it is you'
          : 'Confirming identity'
      }
      subtitle={
        recentAuthError
          ? 'Go back to your account and try again'
          : 'Returning you to the right place'
      }
    >
      <RecentAuthCompleteState
        recentAuth={recentAuth}
        recentAuthError={recentAuthError}
      />
    </AuthShell>
  )
}
