import { expect, test } from 'bun:test'

import { getAnswer } from '@/fixtures/travel'
import { apiAnswer, apiSearchOnly } from '@/fixtures/travel/api-example'
import type { ApiAnswer } from '@/lib/api/travel-types'

import { exampleOf } from './example'

const climbing = getAnswer('climbing')!
const at = '2026-12-24T23:03:35Z'
const example = (answer: ApiAnswer) =>
  exampleOf({ ...answer, generated_at: at })

test('search gives up to three places that have a sentence', () => {
  const answer = apiSearchOnly(climbing, 'model_unavailable')
  const shown = example(answer)!
  // the second place's sentence is not known
  expect(shown.places.map(({ rank }) => rank)).toEqual([1, 3, 4])
  expect(shown.places.every(({ quote }) => quote)).toBe(true)
  expect(shown).toMatchObject({ month: 1, askedAt: at, count: 5, lead: '' })
})

test('a written answer gives its opening and the claims of its first place', () => {
  const shown = example(apiAnswer(climbing))!
  expect(shown.lead).toStartWith('Ton Sai fits best.')
  expect(shown.places).toHaveLength(1)
  expect(shown.places[0]!.claims.length).toBeGreaterThan(1)
  expect(shown.places[0]!.quote).toBeUndefined()
})

test('an answer that shows nothing is no example', () => {
  const answer = apiSearchOnly(climbing, 'model_unavailable')
  const bare = answer.places.map((entry) => ({
    ...entry,
    matches: entry.matches.map(({ passage_id }) => ({ passage_id })),
  }))
  expect(example({ ...answer, places: bare })).toBeNull()
  expect(example({ ...answer, places: [] })).toBeNull()
  expect(example({ ...answer, outcome: 'no_information' })).toBeNull()
  expect(example({ ...apiAnswer(climbing), claims: [] })).toBeNull()
})
