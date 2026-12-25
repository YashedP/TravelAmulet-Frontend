import { AuthErrorState } from '@/components/auth/auth-error-state'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'
import { firstQueryValue } from '@/lib/url/search-params'

type AuthErrorPageProps = {
  searchParams: Promise<{ code?: string | string[]; error?: string | string[] }>
}

export const metadata = buildPageMetadata({
  title: 'Sign-in did not work',
  description: 'Try again, or use another method.',
  path: frontendPaths.authError,
})

export default async function AuthErrorPage({
  searchParams,
}: AuthErrorPageProps) {
  const query = await searchParams
  const code = firstQueryValue(query.code) ?? firstQueryValue(query.error)

  return <AuthErrorState code={code} />
}
