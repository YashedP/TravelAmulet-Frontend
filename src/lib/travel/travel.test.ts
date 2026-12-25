import { expect, test } from 'bun:test'

import { allAnswers, getAnswer } from '@/fixtures/travel'
import { apiAnswer, apiEvents, apiPlace } from '@/fixtures/travel/api-example'
import liveSearch from '@/fixtures/travel/live-search.json'
import { createEventParser, readEvents } from '@/lib/api/event-stream'
import { applyAnswerEvent, type AnswerView } from '@/lib/api/travel'
import type { ApiAnswer, ApiAnswerEvent } from '@/lib/api/travel-types'

import {
  advisoryLabel,
  climateLine,
  climateSpot,
  formatAnswered,
  formatBytes,
  formatKeptUntil,
  sectionLabel,
} from './format'
import {
  introduction,
  isLong,
  matchedSentence,
  opening,
  passageLines,
  quoteRange,
  shorten,
} from './passage'
import { paramMonth, paramText, travelPaths } from './routes'

const climbing = apiAnswer(getAnswer('climbing')!)
const play = (events: ApiAnswerEvent[]) =>
  events.reduce<AnswerView | undefined>(applyAnswerEvent, undefined)

test('the events of an answer put the whole answer back together', () => {
  for (const answer of allAnswers.map(apiAnswer))
    expect(play(apiEvents(answer))).toEqual({ stage: 'done', answer })
  const live = play(liveSearch as unknown as ApiAnswerEvent[])
  expect(live?.stage).toBe('done')
  expect(live?.answer.places).toHaveLength(5)
})

test('when the model fails, everything it wrote goes and the places stay', () => {
  const events = apiEvents(climbing).slice(0, 8)
  const view = play([
    ...events,
    {
      event: 'mode',
      data: {
        mode: 'search_only',
        reason: 'model_unavailable',
        resets_at: null,
      },
    },
  ])!
  expect(view.answer.mode).toBe('search_only')
  expect(view.answer.lead).toEqual([])
  expect(view.answer.needs).toEqual([])
  expect(view.answer.places).toHaveLength(climbing.places.length)
})

test('events are read across any cut, and comments are left out', () => {
  const parse = createEventParser()
  const text = ': hi\r\n\r\nid: 1\nevent: answer\ndata: {"a":1}\n\ndata: x\n\n'
  const events = [...text].flatMap((letter) => parse(letter))
  expect(events).toEqual([
    { event: 'answer', data: '{"a":1}' },
    { event: 'message', data: 'x' },
  ])
})

test('a silent stream ends in an error, and its reader lets go', async () => {
  let left = false
  const body = new ReadableStream({
    cancel: () => {
      left = true
    },
  })
  const read = async () => {
    for await (const event of readEvents(new Response(body), 20)) void event
  }
  expect(read()).rejects.toThrow('silent')
  await Bun.sleep(40)
  expect(left).toBe(true)
})

test('words are marked only where the API says they are', () => {
  const text = 'Tromsø 🏔 has steep climbs.\n- One\n- Two steep'
  const start = [...text].findIndex((_, at) =>
    [...text].slice(at).join('').startsWith('steep'),
  )
  const cite = {
    passage_id: 'p',
    start,
    end: start + 12,
    quote: 'steep climbs',
  }
  expect(passageLines(text, [cite])).toEqual([
    {
      kind: 'text',
      pieces: [
        { text: 'Tromsø 🏔 has ', marked: false },
        { text: 'steep climbs', marked: true },
        { text: '.', marked: false },
      ],
    },
    { kind: 'item', pieces: [{ text: 'One', marked: false }] },
    { kind: 'item', pieces: [{ text: 'Two steep', marked: false }] },
  ])
  // off by one: nothing is marked rather than the wrong words
  expect(quoteRange(text, { ...cite, start: start + 1 })).toBeNull()
})

test('a mark across lines is marked in each of them', () => {
  const text = 'One two\nthree four'
  const cite = { passage_id: 'p', start: 4, end: 13, quote: 'two\nthree' }
  const marked = passageLines(text, [cite]).map(({ pieces }) =>
    pieces.filter((piece) => piece.marked).map((piece) => piece.text),
  )
  expect(marked).toEqual([['two'], ['three']])
})

test('small headings of the guide are told from text, long passages fold', () => {
  expect(passageLines('By plane:\nFly.').map(({ kind }) => kind)).toEqual([
    'heading',
    'text',
  ])
  expect(isLong('short')).toBe(false)
  expect(isLong('x'.repeat(521))).toBe(true)
  expect(sectionLabel('Get in > By plane')).toBe('Get in / By plane')
})

test('climate reads as one month, or as the range of the year', () => {
  const { climate, advisory } = apiPlace('ton-sai')
  expect(climateLine(climate!, 1)).toBe('90°F days, 74°F nights, 12 wet days')
  expect(climateLine(apiPlace('tromso').climate!, null)).toMatch(
    /^Days from \d+°F in \w+ to 64°F in July$/,
  )
  expect(advisoryLabel(advisory!)).toBe('Level 1: Exercise normal precautions')
})

test('addresses carry the question, the answer and the month', () => {
  expect(travelPaths.ask('Surfing in Tokelau?')).toBe(
    '/answer?q=Surfing+in+Tokelau%3F',
  )
  expect(travelPaths.answer('ans_1', 'Where?')).toBe(
    '/answer?q=Where%3F&id=ans_1',
  )
  expect(travelPaths.place('hampi')).toBe('/place/hampi')
  expect(travelPaths.place('hampi', { answer: 'a', month: 2 })).toBe(
    '/place/hampi?answer=a&month=2',
  )
  expect(paramMonth('12')).toBe(11)
  expect(paramMonth('13')).toBeNull()
  expect(paramMonth(undefined)).toBeNull()
  expect(paramText([' a ', 'b'])).toBe('a')
})

test('the first known sentence leads a place, and only where its passage has it', () => {
  const passages = {
    a: { text: 'Nothing here.' },
    b: { text: '- Gero — a hot spring town\n- Ikeda' },
  } as unknown as ApiAnswer['passages']
  const known = { passage_id: 'b', start: 0, end: 26 }
  const quote = '- Gero — a hot spring town'
  const found = matchedSentence(
    [{ passage_id: 'a' }, { ...known, quote }],
    passages,
  )
  // the mark of a list item is not part of the sentence
  expect(found?.words).toBe('Gero — a hot spring town')
  expect(found?.passage).toBe(passages.b)
  for (const wrong of [
    { ...known, start: 1, quote },
    { ...known, quote: '' },
    { ...known, passage_id: 'gone', quote },
  ])
    expect(matchedSentence([wrong], passages)).toBeUndefined()
})

test('a passage opens with its first lines as one paragraph', () => {
  expect(opening('- One\n- Two\n\nThree')).toBe('One Two Three')
  expect(opening('word '.repeat(200)).length).toBeLessThan(262)
})

test('an edit says how it changed the length', () => {
  expect([0, 1, 1453, -1, -27].map(formatBytes)).toEqual([
    'same length',
    '1 byte added',
    '1,453 bytes added',
    '1 byte removed',
    '27 bytes removed',
  ])
})

test('a place is introduced by what it is, not by a note about its article', () => {
  const section = 'Introduction'
  const tokyo = [
    {
      section,
      text: 'Tokyo can be divided into wards. This article is about the wards.\nTokyo (東京) is the capital of Japan.\nTokyo is old.',
    },
    { section: 'Understand', text: 'Tokyo grew.' },
  ]
  expect(introduction('Tokyo', tokyo)).toBe(
    'Tokyo (東京) is the capital of Japan.',
  )
  expect(
    introduction('Algarve', [
      { section, text: 'See also Faro.\nThe Algarve is a region.' },
    ]),
  ).toBe('The Algarve is a region.')
  // no paragraph starts with the name
  expect(
    introduction('Caribbean', [
      { section, text: 'The islands of the sea.\nMore.' },
      { section: 'Understand', text: 'Caribbean food is good.' },
    ]),
  ).toBe('The islands of the sea.')
  expect(introduction('Nowhere', [])).toBeUndefined()
  expect(shorten('Lisbon is the capital, on seven hills', 23)).toBe(
    'Lisbon is the capital…',
  )
  expect(shorten('Short.', 23)).toBe('Short.')
})

test('a town is named only when it is not the place itself', () => {
  const place = apiPlace('el-salvador')
  expect(climateSpot(place)).toBe('La Libertad')
  expect(climateSpot({ ...place, name: 'La Libertad' })).toBeUndefined()
  expect(climateSpot({ ...place, climate: null })).toBeUndefined()
})

test('an answer’s age and its link’s last day are said in the reader’s own time', () => {
  // local times, so this holds in any time zone
  const at = new Date(2026, 11, 24, 15, 42)
  const plain = (text: string) => text.replaceAll('\u202f', ' ')
  expect(
    plain(formatAnswered(at.toISOString(), new Date(2026, 11, 24, 23, 0))),
  ).toBe('Answered today at 3:42 PM')
  expect(
    plain(formatAnswered(at.toISOString(), new Date(2026, 11, 25, 0, 5))),
  ).toBe('Answered December 24 at 3:42 PM')
  expect(formatKeptUntil(new Date(2026, 11, 27, 15, 42).toISOString())).toBe(
    'It works until December 27.',
  )
  // a stored answer from before the API said so
  expect(formatKeptUntil(undefined)).toBe('It works for three days.')
})
