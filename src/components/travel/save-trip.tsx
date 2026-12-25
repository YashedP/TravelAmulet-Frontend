'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { hasProblemCode } from '@/lib/api/problem'
import { sessionQueryOptions, signInOpen } from '@/lib/api/session'
import { saveTrip, tripsQueryKeys, tripsQueryOptions } from '@/lib/api/travel'
import type { ApiAnswer, ApiTripList } from '@/lib/api/travel-types'
import { authPath, clearAnswerToSave, isAnswerToSave } from '@/lib/auth/routes'
import { useHydrated } from '@/lib/use-hydrated'

function refusalOf(error: unknown) {
  if (hasProblemCode(error, 'trip_limit_reached'))
    return 'You have 100 saved trips, the most an account can hold. Remove one, then save this.'
  if (hasProblemCode(error, 'answer_not_found'))
    return 'This answer is no longer kept. Ask the question again, then save it.'
  if (hasProblemCode(error, 'answer_not_written'))
    return 'Only a written answer can be saved.'
  return 'The trip was not saved. Try again.'
}

type SaveState = 'unknown' | 'closed' | 'guest' | 'idle' | 'saving' | 'saved'

/**
 * Keeps an answer as a trip. Somebody who signed in for this comes back here,
 * and it is saved for them, once.
 */
export function useSaveTrip(
  /** Missing until the answer is whole. */
  answer: ApiAnswer | undefined,
  savable: boolean,
  say: (note: string) => void,
) {
  const queryClient = useQueryClient()
  const hydrated = useHydrated()
  // the frame around the page has asked already
  const { data: session, isError } = useQuery({
    ...sessionQueryOptions(),
    retryOnMount: false,
    refetchOnMount: false,
  })
  const userId =
    session?.authenticated && !session.requires_onboarding
      ? session.user?.id
      : undefined
  const trips = useQuery(tripsQueryOptions(savable ? userId : undefined))
  const save = useMutation({
    mutationFn: (id: string) => saveTrip(queryClient, id),
    onSuccess: async (trip) => {
      const queryKey = tripsQueryKeys.list(userId ?? 'anonymous')
      // a first read still on its way was asked before the trip was there
      await queryClient.cancelQueries({ queryKey, exact: true })
      queryClient.setQueryData<ApiTripList>(
        queryKey,
        (list) =>
          list && {
            ...list,
            items: [trip, ...list.items.filter(({ id }) => id !== trip.id)],
          },
      )
      void queryClient.invalidateQueries({ queryKey })
      say('Saved.')
    },
  })
  const id = answer?.id
  const saveAfterSignIn = useEffectEvent((answerId: string) => {
    clearAnswerToSave()
    save.mutate(answerId)
  })
  useEffect(() => {
    if (id && userId && isAnswerToSave(id)) saveAfterSignIn(id)
  }, [id, userId])

  const state: SaveState =
    !hydrated || (!session && !isError)
      ? 'unknown'
      : userId
        ? save.isPending
          ? 'saving'
          : trips.data?.items.some((trip) => trip.answer_id === id)
            ? 'saved'
            : // the list may be on its way, or not readable
              save.isSuccess && !trips.data
              ? 'saved'
              : 'idle'
        : signInOpen(session)
          ? 'guest'
          : 'closed'
  return {
    id,
    state,
    refusal: save.isError ? refusalOf(save.error) : undefined,
    full: hasProblemCode(save.error, 'trip_limit_reached'),
    press: () => {
      if (id && state === 'idle') save.mutate(id)
    },
  }
}

const words = { idle: 'Save trip', saving: 'Saving', saved: 'Saved' }

/**
 * Its place is kept while nobody knows who is reading, and it is absent while
 * nobody can sign in. All its words have their place too, and it keeps the
 * focus while they change.
 */
export function SaveButton({
  id,
  state,
  press,
}: Pick<ReturnType<typeof useSaveTrip>, 'id' | 'state' | 'press'>) {
  if (state === 'closed') return null
  if (state === 'unknown' || (state === 'guest' && !id))
    return (
      <button
        type="button"
        className="ta-back ta-copy"
        data-unknown={state === 'unknown' || undefined}
        disabled
      >
        Sign in to save
      </button>
    )
  if (state === 'guest')
    return (
      <SessionBoundaryLink
        className="ta-back ta-copy"
        href={authPath(frontendPaths.auth, id)}
      >
        Sign in to save
      </SessionBoundaryLink>
    )
  return (
    <button
      type="button"
      className="ta-back ta-copy"
      disabled={!id}
      aria-disabled={state !== 'idle' || undefined}
      onClick={press}
    >
      {Object.entries(words).map(([key, text]) => (
        <span key={key} data-idle={key !== state || undefined}>
          {text}
        </span>
      ))}
    </button>
  )
}

/** Where the saved trip is now. */
export function SavedLink() {
  return (
    <SessionBoundaryLink href={frontendPaths.appTrips}>
      See saved trips
    </SessionBoundaryLink>
  )
}
