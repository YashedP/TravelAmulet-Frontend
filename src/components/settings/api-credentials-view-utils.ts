import type {
  APIKeyListAvailability,
  APIKeySort,
  APIKeySortDirection,
} from '@/lib/api/types'

export type APIKeyPageSize = 25 | 50 | 100

export type APICredentialsViewState = {
  search: string
  availability: APIKeyListAvailability
  sort: APIKeySort
  direction: APIKeySortDirection
  pageSize: APIKeyPageSize
  cursor: string
}

const availabilities = new Set<APIKeyListAvailability>([
  'active',
  'not_yet_valid',
  'expired',
  'suspended',
  'revoked',
  'all',
])
const sorts = new Set<APIKeySort>([
  'created_at',
  'name',
  'last_used_at',
  'expires_at',
])

export function apiCredentialsViewState(
  searchParams: Pick<URLSearchParams, 'get'>,
): APICredentialsViewState {
  const availability = searchParams.get(
    'availability',
  ) as APIKeyListAvailability | null
  const sort = searchParams.get('sort') as APIKeySort | null
  const direction = searchParams.get('direction')
  const pageSize = Number(searchParams.get('page_size'))

  return {
    search: (searchParams.get('q') ?? '').slice(0, 120),
    availability:
      availability && availabilities.has(availability)
        ? availability
        : 'active',
    sort: sort && sorts.has(sort) ? sort : 'created_at',
    direction: direction === 'asc' ? 'asc' : 'desc',
    pageSize: pageSize === 50 || pageSize === 100 ? pageSize : (25 as const),
    cursor: searchParams.get('cursor') ?? '',
  }
}

export function apiCredentialsViewURL(
  pathname: string,
  current: Pick<URLSearchParams, 'toString'>,
  updates: Partial<APICredentialsViewState>,
) {
  const next = new URLSearchParams(current.toString())
  const values: Array<[keyof APICredentialsViewState, string]> = [
    ['search', 'q'],
    ['availability', 'availability'],
    ['sort', 'sort'],
    ['direction', 'direction'],
    ['pageSize', 'page_size'],
    ['cursor', 'cursor'],
  ]

  for (const [property, parameter] of values) {
    if (!(property in updates)) {
      continue
    }
    const value = updates[property]
    const isDefault =
      value === '' ||
      (property === 'availability' && value === 'active') ||
      (property === 'sort' && value === 'created_at') ||
      (property === 'direction' && value === 'desc') ||
      (property === 'pageSize' && value === 25)
    if (isDefault) {
      next.delete(parameter)
    } else {
      next.set(parameter, String(value))
    }
  }

  const query = next.toString()

  return query ? `${pathname}?${query}` : pathname
}

export function hasAPIKeyFilters(view: APICredentialsViewState) {
  return Boolean(view.search || view.availability !== 'active')
}

/** Whether the list is not as it first opens: narrowed, or in another order. */
export function isAPIKeyViewChanged(view: APICredentialsViewState) {
  return (
    hasAPIKeyFilters(view) ||
    view.sort !== 'created_at' ||
    view.direction !== 'desc'
  )
}
