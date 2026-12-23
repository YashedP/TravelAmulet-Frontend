import { AuthCompleteState } from '@/components/auth/auth-complete-state'
import { AuthShell } from '@/components/auth/auth-shell'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'
import { firstQueryValue } from '@/lib/url/search-params'

type AuthCompletePageProps = {
  searchParams: Promise<{
    auth?: string | string[]
    auth_error?: string | string[]
  }>
}

export const metadata = buildPageMetadata({
  title: 'Completing Authentication',
  description: 'Finishing authentication.',
  path: frontendPaths.authComplete,
})

export default async function AuthCompletePage({
  searchParams,
}: AuthCompletePageProps) {
  const query = await searchParams
  const auth = firstQueryValue(query.auth)
  const authError = firstQueryValue(query.auth_error)

  return (
    <AuthShell
      title={authError ? 'Authentication failed' : 'Finishing sign in'}
      subtitle={
        authError
          ? 'The request could not be completed'
          : 'Taking you to the right place'
      }
    >
      <AuthCompleteState auth={auth} authError={authError} />
    </AuthShell>
  )
}
