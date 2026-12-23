import { answers, unansweredQuestion, type AnswerId } from './answers'
import { passages, type PassageId } from './passages'
import { places } from './places'
import { recentChanges } from './recent'
import type { Answer, Passage, Place, SavedTrip } from './types'

export { unansweredQuestion }

/** Newest first. */
export const changes = [...recentChanges].sort((a, b) =>
  b.at.localeCompare(a.at),
)
export type { AnswerId, PassageId }
export type * from './types'

export const allAnswers: readonly Answer[] = Object.values(answers)

export function getAnswer(id: string | undefined): Answer | undefined {
  return allAnswers.find((answer) => answer.id === id)
}

export function getPassage(id: string): Passage {
  const passage = (passages as Record<string, Passage>)[id]
  if (!passage) throw new Error(`Unknown passage: ${id}`)
  return passage
}

export function findPlace(slug: string): Place | undefined {
  return (places as Record<string, Place>)[slug]
}

export function getPlace(slug: string): Place {
  const place = findPlace(slug)
  if (!place) throw new Error(`Unknown place: ${slug}`)
  return place
}

export const placeSlugs: readonly string[] = Object.keys(places)

/** The first answer that ranks a place, for the place page's own question. */
export function answerForPlace(slug: string, preferred?: string) {
  const ranks = (answer: Answer) =>
    answer.places.some((entry) => entry.place === slug)
  const asked = getAnswer(preferred)
  return asked && ranks(asked) ? asked : allAnswers.find(ranks)
}

/** The day someone kept two of the sample answers. */
export const savedTrips: readonly SavedTrip[] = [
  { id: 'trip-climbing', answer: 'climbing', savedAt: '2026-12-22T18:40:00Z' },
  { id: 'trip-japan', answer: 'japan', savedAt: '2026-12-20T09:15:00Z' },
]

/** Sample limits, in the shape the API reports them. */
export const answerLimit = { resetsAt: '2026-12-24T00:00:00Z' } as const
export const questionLimit = { retryAt: '2026-12-23T14:05:00Z' } as const

/** Places the home page ranks by warmth: a spread of climates. */
export const featuredPlaces: readonly string[] = [
  'hampi',
  'rai-leh',
  'ton-sai',
  'waterval-boven',
  'tenerife',
  'kamakura',
  'annecy',
  'kyoto',
  'bled',
  'kandersteg',
  'nikko',
  'tromso',
]
