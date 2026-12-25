import { AuthCompleteState } from '@/components/auth/auth-complete-state'
import { AuthErrorState } from '@/components/auth/auth-error-state'
import { AuthShell } from '@/components/auth/auth-shell'
import { frontendPaths } from '@/config/paths'
import { isAuthCompleteResult } from '@/lib/auth/outcomes'
import { buildPageMetadata } from '@/lib/metadata'
import { firstQueryValue } from '@/lib/url/search-params'

type AuthCompletePageProps = {
  searchParams: Promise<{
    auth?: string | string[]
    auth_error?: string | string[]
  }>
}

export const metadata = buildPageMetadata({
  title: 'Finishing sign-in',
  description: 'Taking you to the right place.',
  path: frontendPaths.authComplete,
})

export default async function AuthCompletePage({
  searchParams,
}: AuthCompletePageProps) {
  const query = await searchParams
  const auth = firstQueryValue(query.auth)
  const authError = firstQueryValue(query.auth_error)

  if (authError || !isAuthCompleteResult(auth))
    return <AuthErrorState code={authError} />

  return (
    <AuthShell title="Finishing sign-in">
      <AuthCompleteState auth={auth} />
    </AuthShell>
  )
}
