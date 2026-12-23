import { allAnswers } from '@/fixtures/travel'

export const versions = ['1', '2', '3'] as const
export type Version = (typeof versions)[number]

export type AnswerState = 'complete' | 'streaming' | 'search-only'

type Param = string | string[] | undefined

const first = (value: Param) => (Array.isArray(value) ? value[0] : value)

export function parseVersion(value: Param): Version {
  return versions.find((version) => version === first(value)) ?? '1'
}

export function parseAnswerState(value: Param): AnswerState {
  const state = first(value)
  return state === 'streaming' || state === 'search-only' ? state : 'complete'
}

export function paramText(value: Param) {
  return first(value)?.trim().slice(0, 400) || undefined
}

function withQuery(
  path: string,
  values: Record<string, string | undefined>,
): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values))
    if (value) query.set(key, value)
  return `${path}?${query}`
}

export const travelPaths = {
  home: (v: Version) => withQuery('/', { v }),
  answer: (v: Version, q: string, state?: AnswerState) =>
    withQuery('/answer', {
      q,
      state: state === 'complete' ? undefined : state,
      v,
    }),
  unanswered: (v: Version, ask: string) => withQuery('/answer', { ask, v }),
  place: (v: Version, slug: string, q?: string) =>
    withQuery(`/place/${slug}`, { q, v }),
}

/**
 * Where a typed question goes in the mocks: one of the sample questions plays
 * its answer, anything else has no sample passages and gets the honest state.
 */
export function askPath(v: Version, question: string) {
  const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')
  const known = allAnswers.find(
    (answer) => plain(answer.question).trim() === plain(question).trim(),
  )
  return known
    ? travelPaths.answer(v, known.id, 'streaming')
    : travelPaths.unanswered(v, question.trim())
}
