'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { toast } from 'sonner'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { getAnswer, getPlace, type SavedTrip } from '@/fixtures/travel'
import { useSessionQuery } from '@/lib/api/session'
import { fahrenheit, formatDay, monthNames } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'
import {
  removeTrip,
  restoreTrip,
  tripsQueryKeys,
  tripsQueryOptions,
} from '@/lib/travel/trips'

import { Answer } from './answer'
import { heat } from './heat'
import { Notice } from './notice'

function useTrips() {
  const { data: session } = useSessionQuery()
  const userId = session?.user?.id
  return { userId, trips: useQuery(tripsQueryOptions(userId)) }
}

function useRemoveTrip(userId: string | undefined) {
  const queryClient = useQueryClient()
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: tripsQueryKeys.list(userId ?? 'anonymous'),
    })
  return useMutation({
    mutationFn: (trip: SavedTrip) => removeTrip(trip.id),
    onSuccess: async (_, trip) => {
      await refresh()
      toast('Trip removed', {
        action: {
          label: 'Undo',
          onClick: () => void restoreTrip(trip).then(refresh),
        },
      })
    },
    onError: () => toast.error('The trip was not removed. Try again.'),
  })
}

export function TripsPage() {
  const { userId, trips } = useTrips()
  const remove = useRemoveTrip(userId)
  return (
    <>
      <h1 className="ta-question">Saved trips</h1>
      {trips.isPending && <TripsLoading />}
      {trips.isError && (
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
      {trips.data?.length === 0 && (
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
      <ul className="ta-trips">
        {trips.data?.map((trip) => (
          <Trip
            key={trip.id}
            trip={trip}
            removing={remove.isPending}
            onRemove={() => remove.mutate(trip)}
          />
        ))}
      </ul>
    </>
  )
}

function Trip({
  trip,
  removing,
  onRemove,
}: {
  trip: SavedTrip
  removing: boolean
  onRemove: () => void
}) {
  const answer = getAnswer(trip.answer)
  if (!answer) return null
  const { month } = answer
  return (
    <li>
      <h2>
        <SessionBoundaryLink href={frontendPaths.appTrip(trip.id)}>
          {answer.question}
        </SessionBoundaryLink>
      </h2>
      <ol className="ta-trip-places">
        {answer.places.map(({ place: slug }) => {
          const place = getPlace(slug)
          const weather = month === null ? null : place.climate?.months[month]
          const high = weather ? fahrenheit(weather.highC) : null
          return (
            <li key={slug}>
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
      <p className="ta-trip-foot">
        Saved {formatDay(trip.savedAt)}
        {month !== null && `, daytime highs for ${monthNames[month]}`}
        <button
          type="button"
          className="ta-back"
          aria-label={`Remove: ${answer.question}`}
          disabled={removing}
          onClick={onRemove}
        >
          Remove
        </button>
      </p>
    </li>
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
  const { trips } = useTrips()
  const trip = trips.data?.find((item) => item.id === id)
  const answer = getAnswer(trip?.answer)
  if (trips.isPending) return <TripsLoading />
  if (!trip || !answer)
    return (
      <>
        <h1 className="ta-question">This trip is not saved</h1>
        <p className="ta-lead">
          It may have been removed.{' '}
          <Link href={frontendPaths.appTrips}>Back to saved trips</Link>
        </p>
      </>
    )
  return (
    <>
      <p className="ta-crumb">
        <Link href={frontendPaths.appTrips}>Saved trips</Link>, saved{' '}
        {formatDay(trip.savedAt)}. This is the answer as it was that day.
      </p>
      <Answer answer={answer} state="complete" saved />
    </>
  )
}
