import { AuthErrorState } from '@/components/auth/auth-error-state'
import { AuthShell } from '@/components/auth/auth-shell'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'
import { firstQueryValue } from '@/lib/url/search-params'

type AuthErrorPageProps = {
  searchParams: Promise<{ code?: string | string[]; error?: string | string[] }>
}

export const metadata = buildPageMetadata({
  title: 'Authentication Error',
  description: 'Authentication could not be completed.',
  path: frontendPaths.authError,
})

export default async function AuthErrorPage({
  searchParams,
}: AuthErrorPageProps) {
  const query = await searchParams
  const code = firstQueryValue(query.code) ?? firstQueryValue(query.error)

  return (
    <AuthShell
      title="Authentication failed"
      subtitle="The request could not be completed"
    >
      <AuthErrorState code={code} />
    </AuthShell>
  )
}
