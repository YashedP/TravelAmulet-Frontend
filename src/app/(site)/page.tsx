import { connection } from 'next/server'

import { Home } from '@/components/travel/home'
import {
  getChanges,
  getExample,
  getFeaturedPlaces,
} from '@/lib/api/travel-server'

export default async function HomePage() {
  // read for each visit, so that an API that was away is not kept as empty
  await connection()
  const [places, changes, example] = await Promise.all([
    getFeaturedPlaces().catch(() => []),
    getChanges(5).catch(() => ({ items: [] })),
    getExample().catch(() => null),
  ])
  return (
    <Home
      places={places}
      changes={changes.items}
      example={example}
      month={new Date().getUTCMonth()}
    />
  )
}
