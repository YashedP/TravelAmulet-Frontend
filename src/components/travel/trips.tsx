'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { toast } from 'sonner'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import {
  hasProblemCode,
  isApiProblemError,
  problemFieldErrors,
} from '@/lib/api/problem'
import { useSessionQuery } from '@/lib/api/session'
import {
  keptAnswerOptions,
  removeTrip,
  renameTrip,
  restoreTrip,
  tripQueryOptions,
  tripsQueryKeys,
  tripsQueryOptions,
} from '@/lib/api/travel'
import type {
  ApiTrip,
  ApiTripList,
  ApiTripSummary,
} from '@/lib/api/travel-types'
import {
  fahrenheit,
  formatDay,
  monthLabel,
  shortName,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { Answer } from './answer'
import { CopyButton, LinkField, useCopyLink } from './copy-link'
import { heat } from './heat'
import { Notice } from './notice'
import { useGlide } from './order'
import { longFrom, QuestionScope } from './question-head'

const nameMaxLength = 120
/** How many trips the API keeps for one person. */
const mostTrips = 100
/** How long the API keeps an answer, so how long its link can work. */
const answerKeptMs = 72 * 60 * 60_000

/** What renaming and removing need of a trip, in the list or on its own page. */
type NamedTrip = { id: string; name: string | null; question: string }

const titleOf = ({ name, question }: NamedTrip) => name ?? question

/**
 * The pressed button is gone, and the visitor has not gone on to something
 * else while the server was asked.
 */
const focusIsLost = () => document.activeElement === document.body

/**
 * Safari does not focus a button that is pressed, so its focus is not lost.
 * Enter in a form's field also clicks its button, without a press.
 */
const takeFocus = (event: MouseEvent<HTMLButtonElement>) => {
  if (event.detail > 0) event.currentTarget.focus()
}

function useUserId() {
  return useSessionQuery().data?.user?.id
}

function useTripCache(userId: string | undefined) {
  const queryClient = useQueryClient()
  const list = tripsQueryKeys.list(userId ?? 'anonymous')
  const one = (id: string) => tripsQueryKeys.trip(userId ?? 'anonymous', id)
  return {
    queryClient,
    one,
    patch: (change: (items: ApiTripSummary[]) => ApiTripSummary[]) =>
      queryClient.setQueryData<ApiTripList>(
        list,
        (data) => data && { ...data, items: change(data.items) },
      ),
    /** An answer on its way was asked before the change. */
    settle: () => queryClient.cancelQueries({ queryKey: list, exact: true }),
    refresh: () =>
      queryClient.invalidateQueries({ queryKey: list, exact: true }),
  }
}

/** Puts a trip back where it stood: the newest one is first. */
function inPlace<Item extends { saved_at: string }>(items: Item[], item: Item) {
  const at = items.findIndex(
    (other) => Date.parse(other.saved_at) < Date.parse(item.saved_at),
  )
  return at < 0 ? [...items, item] : items.toSpliced(at, 0, item)
}

function useRemoveTrip(
  userId: string | undefined,
  onRemoved: (id: string) => void,
) {
  const { queryClient, one, patch, settle, refresh } = useTripCache(userId)
  return useMutation({
    mutationFn: (id: string) => removeTrip(queryClient, id),
    onSuccess: async (_, id) => {
      await settle()
      onRemoved(id)
      patch((items) => items.filter((item) => item.id !== id))
      queryClient.removeQueries({ queryKey: one(id), exact: true })
      void refresh()
    },
    onError: () => toast.error('The trip was not removed. Try again.'),
  })
}

/**
 * Stands where the trip stood until the visitor leaves, and takes the focus
 * that the pressed button had.
 */
function RemovedTrip({
  trip,
  userId,
  onRestored,
}: {
  trip: NamedTrip
  userId: string | undefined
  onRestored: (trip: ApiTripSummary) => void
}) {
  const { queryClient, patch, settle, refresh } = useTripCache(userId)
  const undo = useRef<HTMLButtonElement>(null)
  const why = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (focusIsLost()) undo.current?.focus()
  }, [])
  const restore = useMutation({
    mutationFn: () => restoreTrip(queryClient, trip.id),
    onSuccess: async (back) => {
      await settle()
      patch((items) =>
        inPlace(
          items.filter((item) => item.id !== back.id),
          back,
        ),
      )
      onRestored(back)
      void refresh()
    },
  })
  const tooLate = hasProblemCode(restore.error, 'trip_not_found')
  const full = hasProblemCode(restore.error, 'trip_limit_reached')
  // Undo is gone then, and had the focus
  useLayoutEffect(() => {
    if (tooLate && focusIsLost()) why.current?.focus()
  }, [tooLate])
  const id = `removed-${trip.id}`
  return (
    <div className="ta-removed">
      <p id={id}>{titleOf(trip)} was removed.</p>
      {!tooLate && (
        <button
          ref={undo}
          type="button"
          className="ta-back"
          aria-describedby={id}
          aria-disabled={restore.isPending || undefined}
          onClick={(event) => {
            takeFocus(event)
            if (!restore.isPending) restore.mutate()
          }}
        >
          Undo
        </button>
      )}
      {restore.isError && (
        <p ref={why} role="alert" tabIndex={-1}>
          {tooLate
            ? 'It can no longer be put back. That works for 10 minutes.'
            : full
              ? 'You have 100 saved trips, the most an account can hold. Remove one, then press Undo.'
              : 'The trip was not put back. Try again.'}
        </p>
      )}
    </div>
  )
}

export function TripsPage() {
  const userId = useUserId()
  const trips = useQuery(tripsQueryOptions(userId))
  // for as long as the visitor stays
  const [removed, setRemoved] = useState<ApiTripSummary[]>([])
  const [restored, setRestored] = useState<string>()
  const items = trips.data?.items
  const kept = new Set(items?.map(({ id }) => id))
  const gone = removed.filter(({ id }) => !kept.has(id))
  const rows = gone.reduce(inPlace, items ?? [])
  // a removed trip needs less room, and the ones below it close up
  const list = useRef<HTMLUListElement>(null)
  const measure = useGlide(list, gone.map(({ id }) => id).join())
  const remove = useRemoveTrip(userId, (id) => {
    measure()
    const trip = items?.find((item) => item.id === id)
    if (trip) setRemoved((list) => [...list, trip])
  })
  return (
    <>
      <div className="ta-trips-top">
        <h1 className="ta-question">Saved trips</h1>
        {items && rows.length > 0 && (
          <p>
            {items.length} of {mostTrips}
          </p>
        )}
      </div>
      {trips.isPending && <TripsLoading />}
      {trips.isError && !items && (
        <Notice
          alert
          title="Your saved trips could not be loaded."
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
      {items && rows.length === 0 && (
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
      {rows.length > 0 && (
        <ul className="ta-trips" ref={list}>
          {rows.map((trip) => (
            <li key={trip.id} data-trip={trip.id}>
              {gone.includes(trip) ? (
                <RemovedTrip
                  trip={trip}
                  userId={userId}
                  onRestored={({ id }) => {
                    measure()
                    setRemoved((list) => list.filter((item) => item.id !== id))
                    setRestored(id)
                  }}
                />
              ) : (
                <Trip
                  trip={trip}
                  userId={userId}
                  grab={restored === trip.id}
                  removing={remove.isPending}
                  onRemove={() => {
                    setRestored(undefined)
                    remove.mutate(trip.id)
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Rename and Remove. The name is written in a form elsewhere on the page. */
function TripButtons({
  trip,
  renameRef,
  removing,
  onRename,
  onRemove,
}: {
  trip: NamedTrip
  renameRef: Ref<HTMLButtonElement>
  removing: boolean
  onRename: () => void
  onRemove: () => void
}) {
  const title = titleOf(trip)
  return (
    <>
      <button
        ref={renameRef}
        type="button"
        className="ta-back"
        aria-label={`Rename: ${title}`}
        onClick={onRename}
      >
        Rename
      </button>
      <button
        type="button"
        className="ta-back"
        aria-label={`Remove: ${title}`}
        aria-disabled={removing || undefined}
        onClick={(event) => {
          takeFocus(event)
          if (!removing) onRemove()
        }}
      >
        Remove
      </button>
    </>
  )
}

/** Whether the name is being changed. The focus returns to Rename. */
function useNaming() {
  const [naming, setNaming] = useState(false)
  const renameRef = useRef<HTMLButtonElement>(null)
  const closed = useRef(false)
  // the button is back in the page once this has rendered
  useLayoutEffect(() => {
    if (naming || !closed.current) return
    closed.current = false
    if (focusIsLost()) renameRef.current?.focus()
  }, [naming])
  return {
    naming,
    renameRef,
    open: () => setNaming(true),
    close: () => {
      setNaming(false)
      closed.current = true
    },
  }
}

function Trip({
  trip,
  userId,
  grab,
  removing,
  onRemove,
}: {
  trip: ApiTripSummary
  userId: string | undefined
  /** It was just put back, so the focus goes to it. */
  grab: boolean
  removing: boolean
  onRemove: () => void
}) {
  const { naming, renameRef, open, close } = useNaming()
  const link = useRef<HTMLAnchorElement>(null)
  useLayoutEffect(() => {
    if (grab && focusIsLost()) link.current?.focus()
  }, [grab])
  return (
    <>
      {naming ? (
        <TripName trip={trip} userId={userId} onClose={close} />
      ) : (
        <>
          <h2>
            <SessionBoundaryLink
              ref={link}
              href={frontendPaths.appTrip(trip.id)}
            >
              {titleOf(trip)}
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
              {shortName(place.name)}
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
            <TripButtons
              trip={trip}
              renameRef={renameRef}
              removing={removing}
              onRename={open}
              onRemove={onRemove}
            />
          </p>
        )}
      </div>
    </>
  )
}

/** The trip's own name, in place of its heading. Empty takes it away. */
function TripName({
  trip,
  userId,
  onClose,
}: {
  trip: NamedTrip
  userId: string | undefined
  onClose: () => void
}) {
  const { queryClient, one, patch, settle } = useTripCache(userId)
  const [name, setName] = useState(trip.name ?? '')
  const save = useMutation({
    mutationFn: () => renameTrip(queryClient, trip.id, name.trim() || null),
    onSuccess: async (saved) => {
      await settle()
      patch((items) =>
        items.map((item) => (item.id === saved.id ? saved : item)),
      )
      queryClient.setQueryData<ApiTrip>(
        one(saved.id),
        (data) => data && { ...data, name: saved.name },
      )
      void queryClient.invalidateQueries({ queryKey: tripsQueryKeys.all })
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
      <button
        type="submit"
        className="ta-button"
        aria-disabled={save.isPending || undefined}
        onClick={takeFocus}
      >
        {save.isPending ? 'Saving' : 'Save name'}
      </button>
      <button
        type="button"
        className="ta-back"
        onClick={(event) => {
          takeFocus(event)
          onClose()
        }}
      >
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
    <div className="ta-matches" role="status" aria-label="Loading your trips">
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
  const userId = useUserId()
  const { queryClient, one } = useTripCache(userId)
  // the page keeps what it needs to put the trip back
  const [removed, setRemoved] = useState<ApiTrip>()
  const [grab, setGrab] = useState(false)
  const trip = useQuery({
    ...tripQueryOptions(userId, id),
    enabled: Boolean(userId) && !removed,
  })
  const remove = useRemoveTrip(userId, () => setRemoved(trip.data))
  const [note, say] = useState('')
  const title = trip.data && (trip.data.name ?? trip.data.answer.question)
  useEffect(() => {
    if (title) document.title = `${title} | ${siteConfig.name}`
  }, [title])
  if (removed) {
    const { name, answer } = removed
    return (
      <>
        <BackToTrips />
        <h1 className="ta-question">Trip removed</h1>
        <RemovedTrip
          trip={{ id, name, question: answer.question }}
          userId={userId}
          onRestored={() => {
            queryClient.setQueryData(one(id), removed)
            setGrab(true)
            setRemoved(undefined)
          }}
        />
      </>
    )
  }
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
  const { answer } = trip.data
  return (
    <>
      <p className="sr-only" role="status">
        {note}
      </p>
      <QuestionScope of={answer.id}>
        <Answer
          view={{ stage: 'done', answer }}
          say={say}
          head={(question, widest) => (
            <TripHead
              trip={trip.data}
              userId={userId}
              widest={widest}
              grab={grab}
              say={say}
              removing={remove.isPending}
              onRemove={() => {
                setGrab(false)
                remove.mutate(id)
              }}
            >
              {question}
            </TripHead>
          )}
        />
      </QuestionScope>
    </>
  )
}

function BackToTrips() {
  return (
    <p className="ta-way-back">
      <Link href={frontendPaths.appTrips}>Saved trips</Link>
    </p>
  )
}

/** The visitor's own name for the trip, with the question under it. */
function TripHead({
  trip,
  userId,
  widest,
  grab,
  say,
  removing,
  onRemove,
  children: question,
}: {
  trip: ApiTrip
  userId: string | undefined
  /** The question with the longest month name in it. */
  widest: string | undefined
  /** It was just put back, so the focus goes to it. */
  grab: boolean
  say: (note: string) => void
  removing: boolean
  onRemove: () => void
  children: ReactNode
}) {
  const { id, name, saved_at: savedAt, answer } = trip
  const { naming, renameRef, open, close } = useNaming()
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (grab && focusIsLost()) heading.current?.focus()
  }, [grab])
  const link = useCopyLink(useStillKept(answer), say)
  const named = { id, name, question: answer.question }
  return (
    <>
      <BackToTrips />
      {naming ? (
        <>
          <h1 className="sr-only">{titleOf(named)}</h1>
          <TripName trip={named} userId={userId} onClose={close} />
        </>
      ) : (
        <h1
          ref={heading}
          tabIndex={-1}
          className="ta-question"
          data-long={titleOf(named).length > longFrom || undefined}
          data-widest={name ? undefined : widest}
        >
          <span>{name ?? question}</span>
        </h1>
      )}
      {(name || naming) && (
        <p className="ta-trip-question" data-widest={widest}>
          <span>{question}</span>
        </p>
      )}
      <p className="ta-trip-saved">
        Saved {formatDay(savedAt)}. This is the answer as it was that day.
      </p>
      <div className="ta-question-foot">
        {!naming && (
          <TripButtons
            trip={named}
            renameRef={renameRef}
            removing={removing}
            onRename={open}
            onRemove={onRemove}
          />
        )}
        {link.copy && <CopyButton {...link} />}
        {link.until && <span className="ta-age">{link.until}</span>}
        {link.address && <LinkField address={link.address} />}
      </div>
    </>
  )
}

/**
 * The answer a trip was made from, while the API still has it: only then its
 * link works for somebody else. An old one is not asked for.
 */
function useStillKept({ id, created_at: createdAt }: ApiTrip['answer']) {
  const [now] = useState(() => Date.now())
  return useQuery({
    ...keptAnswerOptions(id),
    enabled: now - Date.parse(createdAt) < answerKeptMs,
    retry: false,
  }).data?.answer
}
