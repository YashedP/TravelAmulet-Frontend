import { describe, expect, test } from 'bun:test'

import { allAnswers, getPassage, getPlace, placeSlugs } from './index'

const citations = allAnswers.flatMap((answer) => [
  ...answer.lead.flatMap((segment) => (segment.cite ? [segment.cite] : [])),
  ...answer.places.flatMap((entry) =>
    [...entry.claims, ...(entry.caution ? [entry.caution] : [])].map(
      (claim) => claim.cite,
    ),
  ),
])

describe('sample answers', () => {
  test('every quote stands word for word in the passage it names', () => {
    expect(citations.length).toBeGreaterThan(40)
    for (const { passage, quote } of citations)
      expect(getPassage(passage).text).toContain(quote)
  })

  test('each question is its phrases put back together', () => {
    for (const answer of allAnswers)
      expect(answer.phrases.map((phrase) => phrase.text).join('')).toBe(
        answer.question,
      )
  })

  test('every need used by a claim or a phrase is declared', () => {
    for (const answer of allAnswers) {
      const needs = new Set(answer.needs.map((need) => need.id))
      for (const phrase of answer.phrases)
        if (phrase.need) expect(needs.has(phrase.need)).toBe(true)
      for (const entry of answer.places)
        for (const claim of entry.claims)
          expect(needs.has(claim.need)).toBe(true)
    }
  })

  test('answers rank three to five places', () => {
    for (const answer of allAnswers) {
      expect(answer.places.length).toBeGreaterThanOrEqual(3)
      expect(answer.places.length).toBeLessThanOrEqual(5)
    }
  })

  test('every place has twelve months and an advisory passage', () => {
    for (const slug of placeSlugs) {
      const place = getPlace(slug)
      expect(place.weather).toHaveLength(12)
      expect(getPassage(place.advisory.passage).source).toBe('advisory')
      for (const id of place.passages)
        expect(getPassage(id).article).toBe(place.name)
    }
  })
})
