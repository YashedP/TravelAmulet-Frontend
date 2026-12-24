import { HowItWorks } from '@/components/travel/how-it-works'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'How it works',
  description:
    'What happens to a question, where the answers come from, what TravelAmulet refuses to do, and how well it does, measured.',
  path: frontendPaths.how,
})

export default function HowItWorksPage() {
  return <HowItWorks />
}
