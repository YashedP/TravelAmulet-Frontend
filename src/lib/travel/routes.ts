import { frontendPaths } from '@/config/paths'

type Param = string | string[] | null | undefined

/** The API's limit for a question. */
export const questionMaxLength = 400

export function paramText(value: Param) {
  const text = Array.isArray(value) ? value[0] : value
  return text?.trim() || undefined
}

/** A month in an address, 1 to 12, as the month's index. */
export function paramMonth(value: Param) {
  const month = Number(paramText(value))
  return Number.isInteger(month) && month >= 1 && month <= 12 ? month - 1 : null
}

function withQuery(
  path: string,
  values: Record<string, string | number | null | undefined>,
) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values))
    if (value) query.set(key, String(value))
  return query.size ? `${path}?${query}` : path
}

export const travelPaths = {
  home: frontendPaths.home,
  changes: frontendPaths.changes,
  /** Asks the question when it opens. */
  ask: (question: string) => withQuery(frontendPaths.answer, { q: question }),
  /** Reads a finished answer. The question is for when it is no longer kept. */
  answer: (id: string, question?: string) =>
    withQuery(frontendPaths.answer, { q: question, id }),
  /** `month` counts from 1, as in the API. */
  place: (id: string, from?: { answer?: string; month?: number | null }) =>
    withQuery(frontendPaths.place(id), {
      answer: from?.answer,
      month: from?.month,
    }),
}
