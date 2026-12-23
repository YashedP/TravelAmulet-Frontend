import { redirect } from 'next/navigation'

import { frontendPaths } from '@/config/paths'

export default function LegacyMagicLinkSentPage() {
  redirect(frontendPaths.auth)
}
