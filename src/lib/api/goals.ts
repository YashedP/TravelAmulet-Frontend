import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
  type QueryClient,
} from '@tanstack/react-query'

import { apiPaths } from '@/config/paths'

import { apiEmpty, apiGet, apiJson, apiMergePatch } from './client'
import type {
  CreateGoalRequest,
  Goal,
  GoalDetailResponse,
  GoalsListResponse,
  GoalSort,
  UpdateGoalEntryRequest,
  UpdateGoalRequest,
} from './types'

type CsrfTokenSource =
  | string
  | null
  | undefined
  | (() => string | null | undefined | Promise<string | null | undefined>)

type GoalsGetOptions = {
  signal?: AbortSignal
}

export type GoalsListParams = {
  limit?: number
  cursor?: string | number
  sort?: GoalSort
}

export const goalsApiPaths = apiPaths.goals

export const goalsQueryKeys = {
  all: ['goals'] as const,
  user: (userId: string) => ['goals', userId] as const,
  dashboard: (userId: string) => ['goals', userId, 'dashboard'] as const,
  lists: (userId: string) => ['goals', userId, 'list'] as const,
  list: (
    userId: string,
    params?: Record<string, string | number | boolean | undefined>,
  ) => ['goals', userId, 'list', params ?? {}] as const,
  details: (userId: string) => ['goals', userId, 'detail'] as const,
  detail: (userId: string, id: string) =>
    ['goals', userId, 'detail', id] as const,
} as const

export const goalsStaleTimes = {
  dashboard: 30_000,
  list: 30_000,
  detail: 30_000,
} as const

const goalsRefreshOptions = {
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
} as const

export function goalsDashboardQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: goalsQueryKeys.dashboard(userId ?? 'anonymous'),
    queryFn: ({ signal }) => listAllGoalsForStats({ signal }),
    enabled: Boolean(userId),
    staleTime: goalsStaleTimes.dashboard,
    ...goalsRefreshOptions,
  })
}

export function goalsListQueryOptions(
  userId: string | undefined,
  params: GoalsListParams = {},
) {
  return infiniteQueryOptions({
    queryKey: goalsQueryKeys.list(userId ?? 'anonymous', params),
    queryFn: ({ pageParam, signal }) =>
      listGoals(
        {
          ...params,
          cursor: pageParam,
        },
        { signal },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_cursor,
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
    staleTime: goalsStaleTimes.list,
    ...goalsRefreshOptions,
  })
}

export function goalDetailQueryOptions(userId: string | undefined, id: string) {
  return queryOptions({
    queryKey: goalsQueryKeys.detail(userId ?? 'anonymous', id),
    queryFn: ({ signal }) => getGoalDetail(id, { signal }),
    enabled: Boolean(userId),
    staleTime: goalsStaleTimes.detail,
    ...goalsRefreshOptions,
  })
}

export function invalidateGoalsCollections(
  queryClient: QueryClient,
  userId: string | undefined,
) {
  if (!userId) {
    return Promise.resolve()
  }

  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: goalsQueryKeys.dashboard(userId),
    }),
    queryClient.invalidateQueries({ queryKey: goalsQueryKeys.lists(userId) }),
  ]).then(() => undefined)
}

export function invalidateGoalDetail(
  queryClient: QueryClient,
  userId: string | undefined,
  id: string,
) {
  if (!userId) {
    return Promise.resolve()
  }

  return queryClient.invalidateQueries({
    queryKey: goalsQueryKeys.detail(userId, id),
  })
}

export function removeGoalDetail(
  queryClient: QueryClient,
  userId: string | undefined,
  id: string,
) {
  if (!userId) {
    return
  }

  queryClient.removeQueries({ queryKey: goalsQueryKeys.detail(userId, id) })
}

export async function listGoals(
  params: GoalsListParams = {},
  options: GoalsGetOptions = {},
) {
  const response = await apiGet<GoalsListResponse>(goalsListPath(params), {
    signal: options.signal,
  })

  return {
    ...response,
    items: response.items ?? [],
  }
}

export function getGoalDetail(id: string, options: GoalsGetOptions = {}) {
  return apiGet<GoalDetailResponse>(apiPaths.goals.detail(id), {
    signal: options.signal,
  })
}

export async function listAllGoalsForStats(options: GoalsGetOptions = {}) {
  const items: Goal[] = []
  let cursor: string | undefined

  do {
    const response = await listGoals(
      {
        limit: 100,
        sort: 'recent',
        cursor,
      },
      options,
    )

    items.push(...response.items)
    cursor = response.next_cursor
  } while (cursor)

  return items
}

export function createGoal(
  body: CreateGoalRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<Goal, CreateGoalRequest>(apiPaths.goals.list, {
    method: 'POST',
    body,
    csrfToken,
  })
}

export function updateGoal(
  id: string,
  body: UpdateGoalRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiMergePatch<GoalDetailResponse, UpdateGoalRequest>(
    apiPaths.goals.detail(id),
    {
      body,
      csrfToken,
    },
  )
}

export function deleteGoal(id: string, csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.goals.detail(id), {
    method: 'DELETE',
    csrfToken,
  })
}

export function completeGoalEntry(
  goalId: string,
  step: number,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty<GoalDetailResponse>(
    apiPaths.goals.completeEntry(goalId, step),
    {
      method: 'POST',
      csrfToken,
    },
  )
}

export function updateGoalEntry(
  goalId: string,
  step: number,
  body: UpdateGoalEntryRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiMergePatch<GoalDetailResponse, UpdateGoalEntryRequest>(
    apiPaths.goals.entry(goalId, step),
    {
      body,
      csrfToken,
    },
  )
}

export function uncompleteGoalEntry(
  goalId: string,
  step: number,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty(apiPaths.goals.entry(goalId, step), {
    method: 'DELETE',
    csrfToken,
  })
}

function goalsListPath(params: GoalsListParams) {
  const searchParams = new URLSearchParams()

  if (params.limit !== undefined) {
    searchParams.set('limit', String(params.limit))
  }

  if (params.cursor !== undefined && params.cursor !== '') {
    searchParams.set('cursor', String(params.cursor))
  }

  if (params.sort) {
    searchParams.set('sort', params.sort)
  }

  const query = searchParams.toString()

  return query ? `${apiPaths.goals.list}?${query}` : apiPaths.goals.list
}
