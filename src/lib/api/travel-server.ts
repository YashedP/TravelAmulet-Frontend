import 'server-only'

import { cache } from 'react'

import { apiPaths } from '@/config/paths'
import { exampleOf } from '@/lib/travel/example'

import { contentGet } from './content'
import { isApiProblemError } from './problem'
import {
  changesPageSize,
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
    return !answer && page.place.climate_status === 'unavailable'
      ? await read(true)
      : page
  } catch (error) {
    if (isApiProblemError(error) && error.status === 404) return null
    throw error
  }
})

export function getChanges(limit = changesPageSize) {
  return contentGet<ApiChangeList>(`${apiPaths.changes}?limit=${limit}`)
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
