import { expect, test } from 'bun:test'

import { apiAnswer, apiEvents, apiSearchOnly, docExamples } from './api-example'
import { allAnswers } from './index'

test('every offset cuts exactly the quoted words out of its passage', () => {
  let cites = 0
  for (const answer of allAnswers) {
    const { places, lead, claims, passages } = apiAnswer(answer)
    for (const cite of [
      ...places.flatMap((entry) => entry.matches),
      ...lead.flatMap((segment) => segment.cite ?? []),
      ...claims.map((claim) => claim.cite),
    ]) {
      if (!('quote' in cite)) continue
      cites++
      const text = [...passages[cite.passage_id]!.text]
      expect(text.slice(cite.start, cite.end).join('')).toBe(cite.quote)
    }
  }
  expect(cites).toBeGreaterThan(100)
})

test('the stream sends places before writing, the lead before claims, claims by rank', () => {
  for (const answer of allAnswers) {
    const full = apiAnswer(answer)
    const order = apiEvents(full).map(({ event }) => event)
    expect(order[0]).toBe('answer')
    expect(order[1]).toBe('places')
    expect(order.at(-1)).toBe('done')
    expect(order.lastIndexOf('lead')).toBeLessThan(order.indexOf('claim'))
    const ranks = full.claims.map(
      (claim) =>
        full.places.find((entry) => entry.place.id === claim.place_id)!.rank,
    )
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
  }
})

test('search only carries nothing that needs the model', () => {
  const result = apiSearchOnly(allAnswers[0]!)
  expect(result.needs).toEqual([])
  expect(result.phrases).toEqual([])
  expect(result.lead).toEqual([])
  expect(result.claims).toEqual([])
  expect(result.places.every((entry) => entry.matches.length > 0)).toBe(true)
})

test('docs/api-needs.md shows the examples as they are made today', async () => {
  const doc = await Bun.file('docs/api-needs.md').text()
  for (const [name, block] of Object.entries(docExamples()))
    expect(
      doc.includes(block),
      `${name}: run bun scripts/api-examples.ts`,
    ).toBe(true)
})
