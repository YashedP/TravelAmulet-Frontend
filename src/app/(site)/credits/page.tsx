import { CreditsPage } from '@/components/travel/credits-page'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Credits',
  description:
    'Who wrote the travel text, where the weather and the advisories come from, and under which licences.',
  path: frontendPaths.credits,
})

export default function CreditsRoute() {
  return <CreditsPage />
}
