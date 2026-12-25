'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { hasProblemCode } from '@/lib/api/problem'
import { signInOpen, useSessionQuery } from '@/lib/api/session'
import { saveTrip, tripsQueryKeys, tripsQueryOptions } from '@/lib/api/travel'
import { useHydrated } from '@/lib/use-hydrated'

function refusal(error: unknown) {
  if (hasProblemCode(error, 'trip_limit_reached'))
    return 'You have as many trips as an account can hold. Remove one, then save this.'
  if (hasProblemCode(error, 'answer_not_found'))
    return 'This answer is no longer kept. Ask the question again, then save it.'
  if (hasProblemCode(error, 'answer_not_written'))
    return 'Only a written answer can be saved.'
  return 'The trip was not saved. Try again.'
}

/**
 * Keeps an answer. Signed out, it leads to sign-in; saved, to the trips. It is
 * absent while nobody can sign in, and until the session says whether they can.
 */
export function SaveTrip({
  answerId,
}: {
  /** Missing until the answer is whole: the button has its place before. */
  answerId?: string
}) {
  const queryClient = useQueryClient()
  const hydrated = useHydrated()
  const { data: session } = useSessionQuery()
  const userId = session?.authenticated ? session.user?.id : undefined
  const trips = useQuery(tripsQueryOptions(userId))
  const save = useMutation({
    mutationFn: (id: string) => saveTrip(queryClient, id),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: tripsQueryKeys.list(userId ?? 'anonymous'),
      }),
  })
  if (!hydrated || (!userId && !signInOpen(session))) return null
  if (!userId && !answerId)
    return (
      <button type="button" className="ta-button" disabled>
        Sign in to save
      </button>
    )
  if (!userId)
    return (
      <SessionBoundaryLink className="ta-button" href={frontendPaths.auth}>
        Sign in to save
      </SessionBoundaryLink>
    )
  if (
    save.isSuccess ||
    trips.data?.items.some((trip) => trip.answer_id === answerId)
  )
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
        // saving twice is harmless, so a list that failed to load is no reason
        // to refuse
        disabled={!answerId || save.isPending || trips.isLoading}
        onClick={() => answerId && save.mutate(answerId)}
      >
        {save.isPending ? 'Saving' : 'Save trip'}
      </button>
      {save.isError && <span role="alert">{refusal(save.error)}</span>}
    </>
  )
}
