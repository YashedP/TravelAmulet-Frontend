import {
  infiniteQueryOptions,
  queryOptions,
  type QueryClient,
} from '@tanstack/react-query'

import { apiPaths } from '@/config/paths'
import { withoutPastLimits } from '@/lib/travel/no-weather'

import { apiEmpty, apiGet, apiJson, apiMergePatch, apiStream } from './client'
import { readEvents } from './event-stream'
import { ApiProblemError } from './problem'
import { sendWithSessionCsrf } from './session'
import {
  changesPageSize,
  type ApiAnswer,
  type ApiAnswerError,
  type ApiAnswerEvent,
  type ApiChangeList,
  type ApiRankedPlace,
  type ApiTrip,
  type ApiTripList,
  type ApiTripSummary,
} from './travel-types'

/**
 * An answer as far as it has arrived. `cut-off` is an answer whose stream
 * broke after the places: they stay, and what was written goes.
 */
export type AnswerView = {
  answer: ApiAnswer
  /** `checking` has the places of search, and nobody has judged them yet. */
  stage: 'searching' | 'checking' | 'writing' | 'done' | 'cut-off'
  /** What stood on the page before the choice came. Many answers have none. */
  candidates?: ApiRankedPlace[]
  /** The API ended a `cut-off` answer itself, so no connection broke. */
  failed?: boolean
}

const withoutText = { lead: [], claims: [], needs: [], phrases: [] }

/** Adds one event to what has arrived. Nothing arrives before `answer`. */
export function applyAnswerEvent(
  view: AnswerView | undefined,
  { event, data }: ApiAnswerEvent,
): AnswerView | undefined {
  if (event === 'answer')
    return {
      stage: 'searching',
      answer: {
        ...data,
        outcome: 'answered',
        places: [],
        passages: {},
        lead: [],
        claims: [],
        not_checked: null,
      },
    }
  if (!view) return view
  const { answer } = view
  switch (event) {
    case 'candidates':
      return {
        stage: 'checking',
        candidates: data.places,
        // they stay when no choice comes
        answer: { ...answer, ...data },
      }
    case 'places':
      return {
        ...view,
        // search writes nothing: `done` follows at once, and says what the
        // top of the page needs
        stage: answer.mode === 'written' ? 'writing' : 'searching',
        answer: {
          ...answer,
          places: data.places,
          // a place that was not chosen may still stand there with its words
          passages: { ...answer.passages, ...data.passages },
        },
      }
    case 'lead':
      return { ...view, answer: { ...answer, lead: [...answer.lead, data] } }
    case 'claim':
      return {
        ...view,
        answer: { ...answer, claims: [...answer.claims, data] },
      }
    case 'mode':
      // the model failed, so nothing it wrote can stand
      return { ...view, answer: { ...answer, ...data, ...withoutText } }
    case 'done':
      return { ...view, stage: 'done', answer: { ...answer, ...data } }
    default:
      return view
  }
}

export const answerQueryKeys = {
  asked: (question: string) => ['answers', 'asked', question] as const,
  kept: (id: string) => ['answers', 'kept', id] as const,
}

const answerCutOff = () =>
  new ApiProblemError({
    type: 'about:blank',
    title: 'The answer was cut off',
    status: 0,
    code: 'answer_cut_off',
  })

/** The API ended the stream itself and said why: nobody's connection broke. */
const answerFailed = ({ code, title, status }: ApiAnswerError) =>
  new ApiProblemError({ type: 'about:blank', title, status, code })

async function getAnswer(id: string, signal?: AbortSignal) {
  return withoutPastLimits(
    await apiGet<ApiAnswer>(apiPaths.answers.answer(id), { signal }),
  )
}

async function askQuestion(
  client: QueryClient,
  question: string,
  signal: AbortSignal,
  onView: (view: AnswerView) => void,
): Promise<AnswerView> {
  const response = await sendWithSessionCsrf(client, (csrfToken) =>
    apiStream(apiPaths.answers.ask, {
      method: 'POST',
      body: { question },
      csrfToken,
      signal,
    }),
  )
  let view: AnswerView | undefined
  let failure: ApiAnswerError | undefined
  try {
    for await (const { event, data } of readEvents(response)) {
      if (event === 'error') {
        failure = JSON.parse(data) as ApiAnswerError
        break
      }
      const sent = JSON.parse(data)
      view = applyAnswerEvent(view, {
        event,
        // an answer to the same question can be a day old
        data:
          event === 'places' || event === 'candidates'
            ? withoutPastLimits(sent)
            : sent,
      } as ApiAnswerEvent)
      if (view?.stage === 'done') return view
      if (view) onView(view)
    }
  } catch (error) {
    if (signal.aborted) throw error
    // otherwise the connection broke, which is handled below
  }
  if (signal.aborted) throw signal.reason
  if (failure && !view?.answer.places.length) throw answerFailed(failure)
  if (!view) throw answerCutOff()
  // Usually gone, because the API stops when its reader leaves. It is there
  // when only the last events were lost.
  const whole = await getAnswer(view.answer.id, signal).catch(() => undefined)
  if (whole) return { stage: 'done', answer: whole }
  if (view.answer.places.length === 0) throw answerCutOff()
  return {
    ...view,
    stage: 'cut-off',
    failed: failure !== undefined,
    answer: { ...view.answer, mode: 'search_only', ...withoutText },
  }
}

/**
 * How long an answer that nobody shows is kept. On the server this would be a
 * timer that holds a page's whole cache long after the page was sent.
 */
const unusedFor = typeof window === 'undefined' ? Infinity : 10 * 60_000

/**
 * Asks, and holds the answer while it arrives. A question costs the visitor
 * part of an allowance, and a slow service gets slower when questions repeat
 * themselves, so nothing but asking it again sends it twice.
 */
export function askedAnswerOptions(question: string) {
  return queryOptions({
    queryKey: answerQueryKeys.asked(question),
    queryFn: async ({ client, queryKey, signal }) => {
      const view = await askQuestion(client, question, signal, (partial) =>
        client.setQueryData(queryKey, partial),
      )
      if (view.stage === 'done')
        client.setQueryData(answerQueryKeys.kept(view.answer.id), view)
      return view
    },
    staleTime: Infinity,
    gcTime: unusedFor,
    retry: false,
    refetchOnReconnect: false,
  })
}

/**
 * Reads a finished answer. It never changes, and is kept for some days.
 * `read` is the same answer, when the website's server has read it already.
 */
export function keptAnswerOptions(id: string, read?: ApiAnswer) {
  return queryOptions({
    queryKey: answerQueryKeys.kept(id),
    queryFn: async ({ signal }): Promise<AnswerView> => ({
      stage: 'done',
      answer: await getAnswer(id, signal),
    }),
    initialData: read && ((): AnswerView => ({ stage: 'done', answer: read })),
    staleTime: Infinity,
    gcTime: unusedFor,
    refetchOnReconnect: false,
  })
}

/** The server reads the first page; "Show more" reads on from there. */
export function changesQueryOptions(first: ApiChangeList) {
  return infiniteQueryOptions({
    queryKey: ['changes'],
    queryFn: ({ pageParam, signal }) =>
      apiGet<ApiChangeList>(
        `${apiPaths.changes}?${new URLSearchParams({
          limit: String(changesPageSize),
          cursor: pageParam,
        })}`,
        { signal },
      ),
    initialPageParam: '',
    initialData: { pages: [first], pageParams: [''] },
    getNextPageParam: (last) => last.next_cursor,
    staleTime: Infinity,
  })
}

export const tripsQueryKeys = {
  all: ['trips'] as const,
  list: (userId: string) => ['trips', userId] as const,
  trip: (userId: string, id: string) => ['trips', userId, id] as const,
}

/** Every trip at once: 100 is both the page's limit and a person's. */
export function tripsQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: tripsQueryKeys.list(userId ?? 'anonymous'),
    queryFn: ({ signal }) =>
      apiGet<ApiTripList>(`${apiPaths.trips.list}?limit=100`, { signal }),
    enabled: Boolean(userId),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

export function tripQueryOptions(userId: string | undefined, id: string) {
  return queryOptions({
    queryKey: tripsQueryKeys.trip(userId ?? 'anonymous', id),
    queryFn: async ({ signal }) => {
      const trip = await apiGet<ApiTrip>(apiPaths.trips.trip(id), { signal })
      return { ...trip, answer: withoutPastLimits(trip.answer) }
    },
    enabled: Boolean(userId),
    staleTime: 30_000,
  })
}

export function saveTrip(client: QueryClient, answerId: string) {
  return sendWithSessionCsrf(client, (csrfToken) =>
    apiJson<ApiTripSummary, { answer_id: string }>(apiPaths.trips.list, {
      method: 'POST',
      body: { answer_id: answerId },
      csrfToken,
    }),
  )
}

export function renameTrip(
  client: QueryClient,
  id: string,
  name: string | null,
) {
  return sendWithSessionCsrf(client, (csrfToken) =>
    apiMergePatch<ApiTripSummary, { name: string | null }>(
      apiPaths.trips.trip(id),
      { body: { name }, csrfToken },
    ),
  )
}

export function removeTrip(client: QueryClient, id: string) {
  return sendWithSessionCsrf(client, (csrfToken) =>
    apiEmpty(apiPaths.trips.trip(id), { method: 'DELETE', csrfToken }),
  )
}

/** Undo. It works for ten minutes after the trip was removed. */
export function restoreTrip(client: QueryClient, id: string) {
  return sendWithSessionCsrf(client, (csrfToken) =>
    apiEmpty<ApiTripSummary>(apiPaths.trips.restore(id), {
      method: 'POST',
      csrfToken,
    }),
  )
}
