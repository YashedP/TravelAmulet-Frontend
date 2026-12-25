import { expect, test } from 'bun:test'

import { getAnswer } from '@/fixtures/travel'
import {
  apiAnswer,
  apiPlacePage,
  apiSearchOnly,
} from '@/fixtures/travel/api-example'

import { chaptersOf, foundFor } from './found'

const sample = getAnswer('climbing')!
const written = apiAnswer(sample)
const searched = apiSearchOnly(sample, 'model_unavailable')
const page = apiPlacePage('hampi', sample)
const plain = apiPlacePage('hampi')

test('what a written answer cites comes first, once, and from the guide only', () => {
  const { passages, others } = foundFor(page, written)
  expect(passages[0]!.cites.length).toBeGreaterThan(0)
  expect(passages.every(({ match }) => !match)).toBe(true)
  for (const { passage, cites } of passages) {
    expect(passage.source).toBe('wikivoyage')
    expect(new Set(cites.map(({ start }) => start)).size).toBe(cites.length)
  }
  expect(others).toHaveLength(4)
  expect(others.map(({ id }) => id)).not.toContain('hampi')
})

test('a match is found also when it is not among the passages of the page', () => {
  const { passages } = foundFor({ ...plain, passages: [] }, searched)
  expect(passages.length).toBeGreaterThan(0)
  expect(passages[0]!.match).toBeDefined()
  expect(passages[0]!.cites).toEqual([])
})

test('matches without a sentence stand back, unless there is nothing better', () => {
  const at = searched.places.findIndex(({ place }) => place.id === 'hampi')
  const [first, second] = plain.passages
  const withMatches = (...ids: string[]) =>
    foundFor(plain, {
      ...searched,
      places: searched.places.map((entry, index) =>
        index === at
          ? {
              ...entry,
              matches: [
                ...ids.map((passage_id) => ({ passage_id })),
                ...(ids.length > 1 ? [entry.matches[0]!] : []),
              ],
            }
          : entry,
      ),
    }).passages
  expect(withMatches(first!.id)).toHaveLength(1)
  const best = withMatches(first!.id, second!.id)
  expect(best.every(({ match }) => match)).toBe(true)
})

test('without the answer the page keeps its own cites, or nothing', () => {
  expect(foundFor(page).passages[0]!.cites.length).toBeGreaterThan(0)
  expect(foundFor(plain)).toEqual({ passages: [], others: [] })
})

test('sections of one chapter stand together, without what was shown', () => {
  const [one] = plain.passages
  const passage = (id: string, section: string) => ({ ...one!, id, section })
  const chapters = chaptersOf(
    [
      passage('a', 'Introduction'),
      passage('b', 'Get in > By plane'),
      passage('c', 'See'),
      passage('d', 'Get in'),
    ],
    [{ passage: passage('c', 'See'), cites: [] }],
  )
  expect(
    chapters.map(({ name, parts }) => [
      name,
      parts.map((part) => part.heading),
    ]),
  ).toEqual([
    ['Introduction', ['']],
    ['Get in', ['By plane', '']],
  ])
})
