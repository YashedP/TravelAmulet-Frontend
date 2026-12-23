import { frontendPaths } from '@/config/paths'
import { allAnswers } from '@/fixtures/travel'

/**
 * How an answer page stands. Until the API is wired in, `?state=` shows each
 * one; `api-needs.md` says which reply leads to which.
 */
export const answerStates = [
  'complete',
  'streaming',
  'search-only',
  'limited',
  'loading',
  'error',
  'rate-limited',
] as const
export type AnswerState = (typeof answerStates)[number]

type Param = string | string[] | undefined
const first = (value: Param) => (Array.isArray(value) ? value[0] : value)

export function parseAnswerState(value: Param): AnswerState {
  const state = first(value)
  return answerStates.find((known) => known === state) ?? 'complete'
}

export function paramText(value: Param) {
  return first(value)?.trim().slice(0, 400) || undefined
}

function withQuery(path: string, values: Record<string, string | undefined>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values))
    if (value) query.set(key, value)
  return query.size ? `${path}?${query}` : path
}

export const travelPaths = {
  home: frontendPaths.home,
  changes: frontendPaths.changes,
  answer: (q: string, state?: AnswerState) =>
    withQuery(frontendPaths.answer, {
      q,
      state: state === 'complete' ? undefined : state,
    }),
  unanswered: (ask: string) => withQuery(frontendPaths.answer, { ask }),
  place: (slug: string, q?: string) =>
    withQuery(frontendPaths.place(slug), { q }),
}

/**
 * Where a typed question goes while answers are samples: a sample question
 * plays its answer, anything else has no passages and gets the honest state.
 */
export function askPath(question: string) {
  const plain = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const known = allAnswers.find(
    (answer) => plain(answer.question) === plain(question),
  )
  return known
    ? travelPaths.answer(known.id, 'streaming')
    : travelPaths.unanswered(question.trim())
}
