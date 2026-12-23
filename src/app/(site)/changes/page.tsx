import type { Metadata } from 'next'
import { connection } from 'next/server'

import { ChangesPage } from '@/components/travel/changes'
import { getChanges } from '@/lib/api/travel-server'

export const metadata: Metadata = { title: 'Recently changed places' }

export default async function RecentChangesPage() {
  await connection()
  return <ChangesPage first={await getChanges()} />
}
