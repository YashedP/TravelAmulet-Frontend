import { queryOptions } from '@tanstack/react-query'

import { savedTrips, type SavedTrip } from '@/fixtures/travel'

/**
 * Saved trips, kept in memory over the sample data until the API holds them.
 * The query keys and the shape of the calls are what the API client will use.
 */
let trips: readonly SavedTrip[] = savedTrips

export const tripsQueryKeys = {
  all: ['trips'] as const,
  list: (userId: string) => ['trips', userId] as const,
}

export function tripsQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: tripsQueryKeys.list(userId ?? 'anonymous'),
    queryFn: async () => trips,
    enabled: Boolean(userId),
    staleTime: 30_000,
  })
}

export async function saveTrip(answer: string, savedAt = new Date()) {
  const known = trips.find((trip) => trip.answer === answer)
  if (known) return known
  const trip = { id: `trip-${answer}`, answer, savedAt: savedAt.toISOString() }
  trips = [trip, ...trips]
  return trip
}

export async function removeTrip(id: string) {
  trips = trips.filter((trip) => trip.id !== id)
}

/** Puts back a trip that was just removed, in its old place. */
export async function restoreTrip(trip: SavedTrip) {
  trips = [...trips.filter((item) => item.id !== trip.id), trip].sort((a, b) =>
    b.savedAt.localeCompare(a.savedAt),
  )
}
