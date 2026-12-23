import type { Metadata } from 'next'

import { TripsPage } from '@/components/travel/trips'

export const metadata: Metadata = { title: 'Saved trips' }

export default function SavedTripsPage() {
  return <TripsPage />
}
