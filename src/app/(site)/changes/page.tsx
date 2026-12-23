import type { Metadata } from 'next'

import { ChangesPage } from '@/components/travel/changes'

export const metadata: Metadata = { title: 'Recently changed places' }

export default function RecentChangesPage() {
  return <ChangesPage />
}
