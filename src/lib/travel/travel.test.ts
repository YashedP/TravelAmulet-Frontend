import { expect, test } from 'bun:test'

import { allAnswers, getPlace } from '@/fixtures/travel'

import { advisoryLine, splitQuote, weatherLine } from './format'
import { askPath, parseAnswerState, parseVersion } from './routes'
import { cutLead, streamAt } from './use-answer-stream'

const climbing = allAnswers[0]!

test('reads the direction and state from the address, with safe defaults', () => {
  expect(parseVersion('2')).toBe('2')
  expect(parseVersion(['3', '1'])).toBe('3')
  expect(parseVersion('9')).toBe('1')
  expect(parseVersion(undefined)).toBe('1')
  expect(parseAnswerState('search-only')).toBe('search-only')
  expect(parseAnswerState('nonsense')).toBe('complete')
})

test('a sample question plays its answer and any other gets the honest state', () => {
  expect(askPath('2', ` ${climbing.question}. `)).toBe(
    '/answer?q=climbing&state=streaming&v=2',
  )
  expect(askPath('1', 'Surfing in Tokelau?')).toBe(
    '/answer?ask=Surfing+in+Tokelau%3F&v=1',
  )
})

test('the stream searches, writes the paragraph, then the claims', () => {
  expect(streamAt(climbing, 0)).toEqual({
    phase: 'searching',
    lead: [],
    claims: 0,
  })
  const writing = streamAt(climbing, 20)
  expect(writing.phase).toBe('writing')
  expect(writing.lead[0]?.text).toBe('Ton Sai fits best. ')
  expect(writing.claims).toBe(0)
  const done = streamAt(climbing, Number.MAX_SAFE_INTEGER)
  expect(done.phase).toBe('done')
  expect(done.lead).toEqual(climbing.lead as never)
})

test('a half-written segment keeps its citation', () => {
  const cut = cutLead(climbing.lead, 6)
  expect(cut.at(-1)?.text).toBe('Winter is ')
  expect(cut.at(-1)?.cite?.passage).toBe('tonsai-season')
})

test('formats weather, advisory and quotes', () => {
  const place = getPlace('ton-sai')
  expect(weatherLine(place, 1)).toBe('90°F days, 74°F nights, 12 wet days')
  expect(advisoryLine(place)).toBe('Level 1: Exercise normal precautions')
  expect(splitQuote('one two three', 'two')).toEqual({
    before: 'one ',
    quote: 'two',
    after: ' three',
  })
})
