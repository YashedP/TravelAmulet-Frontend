import { connection } from 'next/server'

import { Home } from '@/components/travel/home'
import { getChanges, getFeaturedPlaces } from '@/lib/api/travel-server'

export default async function HomePage() {
  // read for each visit, so that an API that was away is not kept as empty
  await connection()
  const [places, changes] = await Promise.all([
    getFeaturedPlaces().catch(() => []),
    getChanges(5).catch(() => ({ items: [] })),
  ])
  return (
    <Home
      places={places}
      changes={changes.items}
      month={new Date().getUTCMonth()}
    />
  )
}
