import type { Metadata } from 'next'

import { TripPage } from '@/components/travel/trips'

export const metadata: Metadata = { title: 'Saved trip' }

export default async function SavedTripPage({
  params,
}: PageProps<'/app/trips/[id]'>) {
  return <TripPage id={(await params).id} />
}
