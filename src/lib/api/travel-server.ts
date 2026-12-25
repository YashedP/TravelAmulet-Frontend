import 'server-only'

import { cache } from 'react'

import { apiPaths } from '@/config/paths'
import { newestOf } from '@/lib/travel/changes'
import { exampleOf } from '@/lib/travel/example'
import { withoutPastLimit, withoutPastLimits } from '@/lib/travel/no-weather'

import { contentGet } from './content'
import { isApiProblemError } from './problem'
import {
  changesPageSize,
  type ApiAnswer,
  type ApiChangeList,
  type ApiExampleAnswer,
  type ApiFeaturedPlace,
  type ApiPlacePage,
} from './travel-types'

/** A place, or null when there is none at this address. */
export const getPlacePage = cache(async (id: string, answer?: string) => {
  const query = answer ? `?${new URLSearchParams({ answer })}` : ''
  const read = (fresh: boolean) =>
    contentGet<ApiPlacePage>(`${apiPaths.places.place(id)}${query}`, { fresh })
  try {
    const page = await read(Boolean(answer))
    // A visit makes the API read weather it does not have yet, so a kept reply
    // without it is soon out of date.
    const now =
      !answer && page.place.climate_status === 'unavailable'
        ? await read(true)
        : page
    return { ...now, place: withoutPastLimit(now.place) }
  } catch (error) {
    if (isApiProblemError(error) && error.status === 404) return null
    throw error
  }
})

/** A page is whole without it, or its browser asks, so nothing waits long. */
const answerTimeoutMs = 1000

/** A finished answer, or nothing when it is too old, too slow or unknown. */
export const getAnswer = cache(async (id: string) => {
  try {
    return withoutPastLimits(
      await contentGet<ApiAnswer>(apiPaths.answers.answer(id), {
        fresh: true,
        timeoutMs: answerTimeoutMs,
      }),
    )
  } catch {
    return undefined
  }
})

const changesPath = `${apiPaths.changes}?limit=${changesPageSize}`

export function getChanges() {
  return contentGet<ApiChangeList>(changesPath)
}

/** After this the kept reply is good enough. */
const latestTimeoutMs = 2000

/**
 * The changes as they are now, for the page that tells how fast the newest one
 * was: a kept reply can be hours old when nobody visits. That one is still
 * better than an error.
 */
export function getLatestChanges() {
  return contentGet<ApiChangeList>(changesPath, {
    fresh: true,
    timeoutMs: latestTimeoutMs,
  }).catch(getChanges)
}

/** One line of How it works, which does not wait long for it. */
const newestTimeoutMs = 1000

/** The newest edit in search, or nothing when there is no answer or no news. */
export async function getNewestChange() {
  try {
    const { items } = await contentGet<ApiChangeList>(
      `${apiPaths.changes}?limit=1`,
      { fresh: true, timeoutMs: newestTimeoutMs },
    )
    return newestOf(items)
  } catch {
    return undefined
  }
}

export async function getFeaturedPlaces() {
  const { places } = await contentGet<{ places: ApiFeaturedPlace[] }>(
    apiPaths.places.featured,
  )
  return places
}

/** The page is whole without it, so it does not wait long. */
const exampleTimeoutMs = 1500

/** One finished answer for the home page, cut to what it shows there. */
export async function getExample() {
  return exampleOf(
    await contentGet<ApiExampleAnswer>(apiPaths.answers.example, {
      timeoutMs: exampleTimeoutMs,
    }),
  )
}
