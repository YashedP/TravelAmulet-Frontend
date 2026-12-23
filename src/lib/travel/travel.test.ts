import { expect, test } from 'bun:test'

import { getAnswer, getPassage, getPlace } from '@/fixtures/travel'

import {
  advisoryLabel,
  climateLine,
  excerpt,
  matchesFor,
  splitQuote,
} from './format'
import { askPath, parseAnswerState, travelPaths } from './routes'
import { removeTrip, restoreTrip, saveTrip, tripsQueryOptions } from './trips'
import { cutLead, streamAt } from './use-answer-stream'

const climbing = getAnswer('climbing')!

test('reads the state from the address, with a safe default', () => {
  expect(parseAnswerState('search-only')).toBe('search-only')
  expect(parseAnswerState(['limited', 'error'])).toBe('limited')
  expect(parseAnswerState('nonsense')).toBe('complete')
})

test('a sample question plays its answer and any other gets the honest state', () => {
  expect(askPath(` ${climbing.question}. `)).toBe(
    '/answer?q=climbing&state=streaming',
  )
  expect(askPath('Surfing in Tokelau?')).toBe(
    '/answer?ask=Surfing+in+Tokelau%3F',
  )
  expect(travelPaths.place('hampi')).toBe('/place/hampi')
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
  expect(done.lead).toHaveLength(climbing.lead.length)
})

test('a half-written segment keeps its citation', () => {
  const cut = cutLead(climbing.lead, 6)
  expect(cut.at(-1)?.text).toBe('Winter is ')
  expect(cut.at(-1)?.cite?.passage).toBe('tonsai-season')
})

test('climate reads as one month, or as the range of the year', () => {
  const { climate } = getPlace('ton-sai')
  expect(climateLine(climate!, 1)).toBe('90°F days, 74°F nights, 12 wet days')
  expect(climateLine(getPlace('tromso').climate!, null)).toMatch(
    /^Days from \d+°F in \w+ to 64°F in July$/,
  )
  expect(advisoryLabel(getPlace('ton-sai').advisory!)).toBe(
    'Level 1: Exercise normal precautions',
  )
})

test('search alone shows each passage once, and at most three', () => {
  const matches = matchesFor(climbing, 'ton-sai')
  expect(matches).toHaveLength(3)
  expect(new Set(matches.map(({ passage }) => passage)).size).toBe(3)
  for (const { passage, quote } of matches)
    expect(splitQuote(getPassage(passage).text, quote).quote).toBe(quote)
})

test('a trip is saved once, removed, and put back where it was', async () => {
  const list = () =>
    tripsQueryOptions('user').queryFn!({} as never) as Promise<
      readonly { id: string }[]
    >
  const before = (await list()).map(({ id }) => id)
  const trip = await saveTrip('aurora')
  expect(await saveTrip('aurora')).toEqual(trip)
  expect((await list())[0]?.id).toBe(trip.id)
  await removeTrip(trip.id)
  expect((await list()).map(({ id }) => id)).toEqual(before)
  await restoreTrip(trip)
  expect((await list())[0]?.id).toBe(trip.id)
  await removeTrip(trip.id)
})

test('a match without exact words shows the start of its passage', () => {
  const { text } = getPassage('hampi-weather')
  const start = excerpt(text, '')
  expect(start.length).toBeLessThan(190)
  expect(start.endsWith('…”')).toBe(true)
  expect(text.startsWith(start.slice(1, -2))).toBe(true)
  expect(excerpt(text, 'strong winds')).toBe('“strong winds”')
  expect(splitQuote(text, '').before).toBe(text)
})
