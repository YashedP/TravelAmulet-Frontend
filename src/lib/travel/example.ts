import type {
  ApiClaim,
  ApiExampleAnswer,
  ApiPlace,
} from '@/lib/api/travel-types'

import { matchedSentence } from './passage'

/** What the home page shows of a finished answer. */
export type Example = {
  id: string
  question: string
  /** Counts from 0. Null when the question names no month. */
  month: number | null
  askedAt: string
  /** Every place of the answer, also those not shown here. */
  count: number
  /** The opening paragraph of a written answer. */
  lead: string
  places: {
    rank: number
    place: ApiPlace
    /** The guide's closest sentence, from search. */
    quote?: string
    /** What the model wrote, in a written answer. */
    claims: Pick<ApiClaim, 'kind' | 'text'>[]
  }[]
}

const mostPlaces = 3
const mostClaims = 3

/**
 * The part of an answer that shows what asking gives: places with a sentence
 * of the guide, or the first place with the claims about it. Null when there
 * is nothing to show, and the page does without.
 */
export function exampleOf(answer: ApiExampleAnswer): Example | null {
  const { places, passages, claims, month, outcome } = answer
  if (outcome !== 'answered') return null
  const written = answer.mode === 'written'
  const shown = places
    .map(({ rank, place, matches }) => ({
      rank,
      place,
      quote: written ? undefined : matchedSentence(matches, passages)?.words,
      claims: written
        ? claims
            .filter((claim) => claim.place_id === place.id)
            .slice(0, mostClaims)
            .map(({ kind, text }) => ({ kind, text }))
        : [],
    }))
    .filter(({ quote, claims: said }) => quote || said.length > 0)
    .slice(0, written ? 1 : mostPlaces)
  if (shown.length === 0) return null
  return {
    id: answer.id,
    question: answer.question,
    month: month === null ? null : month - 1,
    askedAt: answer.generated_at,
    count: places.length,
    lead: written ? answer.lead.map(({ text }) => text).join('') : '',
    places: shown,
  }
}
