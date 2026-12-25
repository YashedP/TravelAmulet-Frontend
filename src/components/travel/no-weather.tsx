'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import type { ApiPlace } from '@/lib/api/travel-types'
import { formatLocalTime } from '@/lib/travel/format'
import {
  whyNoneHasWeather,
  whyNoWeather,
  type NoWeather,
} from '@/lib/travel/no-weather'
import { useHydrated } from '@/lib/use-hydrated'
import { cn } from '@/lib/utils'

import { Notice } from './notice'

const usedUp = 'Today’s allowance from the free weather source is used up'
const widestTime = '12:00 AM'

/** The server does not know the visitor's time zone, so it only keeps the room. */
function LocalTime({
  before,
  resets,
}: {
  before: string
  resets: string | undefined
}) {
  const local = useHydrated()
  if (!resets) return '.'
  return (
    <span className={local ? undefined : 'invisible'}>
      {`${before} ${local ? formatLocalTime(resets) : widestTime}.`}
    </span>
  )
}

/** Why there is no weather, beside a place or once for a list of them. */
export function WeatherMissing({
  places,
  className,
}: {
  places: readonly ApiPlace[]
  className?: string
}) {
  const one = places.length === 1
  if (one && places[0]!.climate_status === 'no_location')
    return (
      <p className={className}>
        No climate: this area is too large for one set of numbers.
      </p>
    )
  const { reason, resets } = whyNoneHasWeather(places)
  const title = `No weather for ${one ? 'this place' : 'these places'} yet.`
  const pages = one ? 'its page' : 'their pages'
  if (reason === 'daily_limit')
    return (
      <p
        className={cn('ta-room', className)}
        data-room={`${title} ${usedUp} until ${widestTime}.`}
      >
        <span>
          {title} {usedUp}
          <LocalTime before=" until" resets={resets} />
        </span>
      </p>
    )
  return (
    <p className={className}>
      {title}
      {reason === 'queued' && ` Look on ${pages} in a minute.`}
      {reason === 'failed' && ` We could not read it. Look on ${pages} later.`}
    </p>
  )
}

const words: Record<
  Exclude<NoWeather['reason'], 'daily_limit'>,
  { first: string; again: string }
> = {
  queued: {
    first:
      'It is on its way. It usually comes within a minute, so look again then.',
    again:
      'It is still on its way. That takes longer when many places are waiting.',
  },
  failed: {
    first: 'We could not read it from the weather source. Look again later.',
    again: 'We still could not read it. Look again later.',
  },
  unknown: {
    first:
      'It usually comes within a minute. On a busy day it can take until tomorrow.',
    again: 'Still nothing. On a busy day it can take until tomorrow.',
  },
}

/**
 * The same on a place's own page, whose visit puts the place on a list that is
 * read in the background. Looking again can change the reason, and has room for
 * the longest one, so that nothing below it moves.
 */
export function NoWeatherYet({
  place,
  onLook,
}: {
  place: ApiPlace
  onLook: () => void
}) {
  const router = useRouter()
  const [looking, look] = useTransition()
  // what stood there when it was pressed: only the same again is "still"
  const [before, setBefore] = useState<NoWeather['reason']>()
  const status = useRef<HTMLSpanElement>(null)
  const { reason, resets } = whyNoWeather(place)
  const limited = reason === 'daily_limit'
  const again = before !== undefined
  useEffect(() => {
    // the button took the focus with it, unless the reader had moved on
    if (again && limited && document.activeElement === document.body)
      status.current?.focus({ preventScroll: true })
  }, [again, limited])
  const title = 'No weather for this place yet.'
  return (
    <Notice
      title={title}
      room={`${title} ${usedUp}. It resets at ${widestTime}.`}
      action={
        limited ? (
          // looking again cannot help before the reset
          again && (
            <span className="ta-back invisible" aria-hidden="true">
              Look again
            </span>
          )
        ) : (
          <button
            type="button"
            className="ta-back"
            // not `disabled`: that would take the focus away
            aria-disabled={looking}
            onClick={(event) => {
              if (looking) return
              // Safari does not focus a button that is pressed
              event.currentTarget.focus()
              setBefore(reason)
              onLook()
              look(() => router.refresh())
            }}
          >
            Look again
          </button>
        )
      }
    >
      <span
        role="status"
        ref={status}
        tabIndex={again && limited ? -1 : undefined}
      >
        {limited ? (
          <>
            {usedUp}
            {resets && '.'}
            <LocalTime before=" It resets at" resets={resets} />
          </>
        ) : (
          words[reason][before === reason && !looking ? 'again' : 'first']
        )}
      </span>
    </Notice>
  )
}
