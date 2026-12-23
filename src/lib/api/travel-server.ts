import 'server-only'

import { cache } from 'react'

import { apiPaths } from '@/config/paths'

import { contentGet } from './content'
import { isApiProblemError } from './problem'
import {
  changesPageSize,
  type ApiChangeList,
  type ApiFeaturedPlace,
  type ApiPlacePage,
} from './travel-types'

/** A place, or null when there is none at this address. */
export const getPlacePage = cache(async (id: string, answer?: string) => {
  const query = answer ? `?${new URLSearchParams({ answer })}` : ''
  try {
    return await contentGet<ApiPlacePage>(
      `${apiPaths.places.place(id)}${query}`,
      { fresh: Boolean(answer) },
    )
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
