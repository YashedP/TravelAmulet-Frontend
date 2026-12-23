import { answers, unansweredQuestion, type AnswerId } from './answers'
import { passages, type PassageId } from './passages'
import { places } from './places'
import { recentChanges } from './recent'
import type { Answer, Passage, Place } from './types'

export { recentChanges, unansweredQuestion }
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
