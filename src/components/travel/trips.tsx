'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { isApiProblemError, problemFieldErrors } from '@/lib/api/problem'
import { useSessionQuery } from '@/lib/api/session'
import {
  removeTrip,
  renameTrip,
  restoreTrip,
  tripQueryOptions,
  tripsQueryKeys,
  tripsQueryOptions,
} from '@/lib/api/travel'
import type { ApiTripList, ApiTripSummary } from '@/lib/api/travel-types'
import { fahrenheit, formatDay, monthLabel } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { Answer } from './answer'
import { heat } from './heat'
import { Notice } from './notice'
import { QuestionScope } from './question-head'

const nameMaxLength = 120

function useUserId() {
  return useSessionQuery().data?.user?.id
}

function useTripList(userId: string | undefined) {
  const queryClient = useQueryClient()
  const queryKey = tripsQueryKeys.list(userId ?? 'anonymous')
  return {
    queryClient,
    patch: (change: (items: ApiTripSummary[]) => ApiTripSummary[]) =>
      queryClient.setQueryData<ApiTripList>(
        queryKey,
        (list) => list && { ...list, items: change(list.items) },
      ),
    refresh: () => queryClient.invalidateQueries({ queryKey }),
  }
}

function useRemoveTrip(userId: string | undefined) {
  const { queryClient, patch, refresh } = useTripList(userId)
  const restore = useMutation({
    mutationFn: (trip: ApiTripSummary) => restoreTrip(queryClient, trip.id),
    onSuccess: refresh,
    onError: () =>
      toast.error(
        'The trip was not put back. It can be undone for 10 minutes.',
      ),
  })
  return useMutation({
    mutationFn: (trip: ApiTripSummary) => removeTrip(queryClient, trip.id),
    onSuccess: (_, trip) => {
      patch((items) => items.filter((item) => item.id !== trip.id))
      void refresh()
      toast('Trip removed', {
        action: { label: 'Undo', onClick: () => restore.mutate(trip) },
      })
    },
    onError: () => toast.error('The trip was not removed. Try again.'),
  })
}

export function TripsPage() {
  const userId = useUserId()
  const trips = useQuery(tripsQueryOptions(userId))
  const remove = useRemoveTrip(userId)
  const items = trips.data?.items
  return (
    <>
      <h1 className="ta-question">Saved trips</h1>
      {trips.isPending && <TripsLoading />}
      {trips.isError && !items && (
        <Notice
          alert
          title="Your trips could not be loaded."
          action={
            <button
              type="button"
              className="ta-button"
              onClick={() => void trips.refetch()}
            >
              Try again
            </button>
          }
        />
      )}
      {items?.length === 0 && (
        <>
          <p className="ta-lead">
            You have no saved trips. Ask a question, then press Save trip.
          </p>
          <p className="ta-actions">
            <Link className="ta-button" href={travelPaths.home}>
              Ask a question
            </Link>
          </p>
        </>
      )}
      {items && items.length > 0 && (
        <ul className="ta-trips">
          {items.map((trip) => (
            <Trip
              key={trip.id}
              trip={trip}
              userId={userId}
              removing={remove.isPending}
              onRemove={() => remove.mutate(trip)}
            />
          ))}
        </ul>
      )}
    </>
  )
}

function Trip({
  trip,
  userId,
  removing,
  onRemove,
}: {
  trip: ApiTripSummary
  userId: string | undefined
  removing: boolean
  onRemove: () => void
}) {
  const [naming, setNaming] = useState(false)
  const rename = useRef<HTMLButtonElement>(null)
  const closed = useRef(false)
  // the button is back in the page once this has rendered
  useLayoutEffect(() => {
    if (naming || !closed.current) return
    closed.current = false
    rename.current?.focus()
  }, [naming])
  const title = trip.name ?? trip.question
  return (
    <li>
      {naming ? (
        <TripName
          trip={trip}
          userId={userId}
          onClose={() => {
            setNaming(false)
            closed.current = true
          }}
        />
      ) : (
        <>
          <h2>
            <SessionBoundaryLink href={frontendPaths.appTrip(trip.id)}>
              {title}
            </SessionBoundaryLink>
          </h2>
          {trip.name && <p>{trip.question}</p>}
        </>
      )}
      <ol className="ta-trip-places">
        {trip.places.map((place) => {
          const high = place.high_c === null ? null : fahrenheit(place.high_c)
          return (
            <li key={place.id}>
              {place.name}
              {high !== null && (
                <span className="ta-high" data-heat={heat(high)}>
                  {high}°F
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div className="ta-trip-foot">
        <p>
          Saved {formatDay(trip.saved_at)}
          {trip.month !== null &&
            `, daytime highs for ${monthLabel(trip.month - 1)}`}
        </p>
        {!naming && (
          <p>
            <button
              ref={rename}
              type="button"
              className="ta-back"
              aria-label={`Rename: ${title}`}
              onClick={() => setNaming(true)}
            >
              Rename
            </button>
            <button
              type="button"
              className="ta-back"
              aria-label={`Remove: ${title}`}
              disabled={removing}
              onClick={onRemove}
            >
              Remove
            </button>
          </p>
        )}
      </div>
    </li>
  )
}

/** The trip's own name, in place of its heading. Empty takes it away. */
function TripName({
  trip,
  userId,
  onClose,
}: {
  trip: ApiTripSummary
  userId: string | undefined
  onClose: () => void
}) {
  const { queryClient, patch } = useTripList(userId)
  const [name, setName] = useState(trip.name ?? '')
  const save = useMutation({
    mutationFn: () => renameTrip(queryClient, trip.id, name.trim() || null),
    onSuccess: (saved) => {
      patch((items) =>
        items.map((item) => (item.id === saved.id ? saved : item)),
      )
      void queryClient.invalidateQueries({
        queryKey: tripsQueryKeys.trip(userId ?? 'anonymous', trip.id),
      })
      onClose()
    },
  })
  return (
    <form
      className="ta-trip-name"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        if (!save.isPending) save.mutate()
      }}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <label>
        <span className="sr-only">Name of this trip</span>
        <input
          autoFocus
          value={name}
          maxLength={nameMaxLength}
          placeholder={trip.question}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button type="submit" className="ta-button" disabled={save.isPending}>
        {save.isPending ? 'Saving' : 'Save name'}
      </button>
      <button type="button" className="ta-back" onClick={onClose}>
        Cancel
      </button>
      {save.isError && (
        <p role="alert">
          {problemFieldErrors(save.error)?.name ??
            'The name was not saved. Try again.'}
        </p>
      )}
    </form>
  )
}

export function TripsLoading() {
  return (
    <div className="ta-skeleton" role="status" aria-label="Loading your trips">
      {[0, 1].map((row) => (
        <div key={row}>
          <div className="ta-wait" />
          <div className="ta-wait ta-wait-strip" />
        </div>
      ))}
    </div>
  )
}

export function TripPage({ id }: { id: string }) {
  const trip = useQuery(tripQueryOptions(useUserId(), id))
  const [note, say] = useState('')
  if (trip.isPending) return <TripsLoading />
  if (!trip.data) {
    const missing =
      isApiProblemError(trip.error) && [404, 422].includes(trip.error.status)
    return missing ? (
      <>
        <h1 className="ta-question">This trip is not saved</h1>
        <p className="ta-lead">
          It may have been removed.{' '}
          <Link href={frontendPaths.appTrips}>Back to saved trips</Link>
        </p>
      </>
    ) : (
      <>
        <h1 className="ta-question">Saved trip</h1>
        <Notice
          alert
          title="This trip could not be loaded."
          action={
            <button
              type="button"
              className="ta-button"
              onClick={() => void trip.refetch()}
            >
              Try again
            </button>
          }
        />
      </>
    )
  }
  const { name, saved_at: savedAt, answer } = trip.data
  return (
    <>
      <p className="ta-crumb">
        <Link href={frontendPaths.appTrips}>Saved trips</Link>
        {name && `, ${name}`}, saved {formatDay(savedAt)}. This is the answer as
        it was that day.
      </p>
      <p className="sr-only" role="status">
        {note}
      </p>
      <QuestionScope of={answer.id}>
        <Answer view={{ stage: 'done', answer }} say={say} saved />
      </QuestionScope>
    </>
  )
}
