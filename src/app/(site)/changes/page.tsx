import { connection } from 'next/server'

import { ChangesPage } from '@/components/travel/changes'
import { frontendPaths } from '@/config/paths'
import { getChanges } from '@/lib/api/travel-server'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Recent changes',
  description:
    'The newest edits to Wikivoyage, as they reach TravelAmulet’s search.',
  path: frontendPaths.changes,
})

export default async function RecentChangesPage() {
  await connection()
  return <ChangesPage first={await getChanges({ fresh: true })} />
}
