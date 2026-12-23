'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { useSessionQuery } from '@/lib/api/session'
import { useHydrated } from '@/lib/use-hydrated'
import { saveTrip, tripsQueryKeys, tripsQueryOptions } from '@/lib/travel/trips'

/** Keeps an answer. Signed out, it leads to sign-in; saved, to the trips. */
export function SaveTrip({ answer }: { answer: string }) {
  const queryClient = useQueryClient()
  const hydrated = useHydrated()
  const { data: session, isPending } = useSessionQuery()
  const userId = session?.authenticated ? session.user?.id : undefined
  const trips = useQuery(tripsQueryOptions(userId))
  const save = useMutation({
    mutationFn: () => saveTrip(answer),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: tripsQueryKeys.list(userId ?? 'anonymous'),
      }),
  })
  if (!hydrated || isPending)
    return (
      <button type="button" className="ta-button" disabled>
        Save trip
      </button>
    )
  if (!userId)
    return (
      <SessionBoundaryLink className="ta-button" href={frontendPaths.auth}>
        Sign in to save
      </SessionBoundaryLink>
    )
  if (trips.data?.some((trip) => trip.answer === answer))
    return (
      <span role="status">
        Saved to <Link href={frontendPaths.appTrips}>your trips</Link>
      </span>
    )
  return (
    <>
      <button
        type="button"
        className="ta-button"
        disabled={save.isPending || trips.isPending}
        onClick={() => save.mutate()}
      >
        {save.isPending ? 'Saving' : 'Save trip'}
      </button>
      {save.isError && (
        <span role="alert">The trip was not saved. Try again.</span>
      )}
    </>
  )
}
