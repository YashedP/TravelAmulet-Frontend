import { expect, test } from 'bun:test'

import { allAnswers, getAnswer } from '@/fixtures/travel'
import { apiAnswer, apiEvents, apiPlace } from '@/fixtures/travel/api-example'
import liveSearch from '@/fixtures/travel/live-search.json'
import { createEventParser, readEvents } from '@/lib/api/event-stream'
import { applyAnswerEvent, type AnswerView } from '@/lib/api/travel'
import type { ApiAnswer, ApiAnswerEvent } from '@/lib/api/travel-types'

import {
  advisoryLabel,
  climateFacts,
  climateLine,
  climateSpot,
  formatAnswered,
  formatBytes,
  formatKeptUntil,
  sectionLabel,
  shortName,
  stepsAbove,
} from './format'
import {
  whyNoneHasWeather,
  whyNoWeather,
  withoutPastLimit,
  withoutPastLimits,
} from './no-weather'
import {
  firstSentence,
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

test('a place says what it is in one sentence', () => {
  expect(
    firstSentence('Sintra is a town in Portugal. Its setting houses a palace.'),
  ).toBe('Sintra is a town in Portugal.')
  // a short form does not end a sentence
  expect(
    firstSentence(
      'Nevis lies south of St. Kitts, near the U.S. Virgin Islands. It is small.',
    ),
  ).toBe('Nevis lies south of St. Kitts, near the U.S. Virgin Islands.')
  expect(firstSentence('Sts. Peter and Paul is a town. It is small.')).toBe(
    'Sts. Peter and Paul is a town.',
  )
  expect(firstSentence('It is a park in the U.S. The valley is big.')).toBe(
    'It is a park in the U.S.',
  )
  const strip = 'Vegas has famous streets (e.g. The Strip) and casinos.'
  expect(firstSentence(`${strip} It is hot.`)).toBe(strip)
  const long = firstSentence(`Oslo is ${'very '.repeat(80)}calm.`)
  expect(long.length).toBeLessThanOrEqual(281)
  expect(long).toEndWith('very…')
  // a browser or server that cannot tell sentences
  const { Segmenter } = Intl
  try {
    Object.assign(Intl, { Segmenter: undefined })
    expect(firstSentence('word '.repeat(60)).length).toBeLessThanOrEqual(201)
  } finally {
    Object.assign(Intl, { Segmenter })
  }
})

test('the twelve months say what is warmest and driest, and never when to go', () => {
  const facts = (highs: number[], wet: number[]) =>
    climateFacts({
      ...climbing.places[0]!.place.climate!,
      months: highs.map((high, month) => ({
        high_c: ((high - 32) * 5) / 9,
        low_c: 0,
        wet_days: wet[month]!,
      })),
    })
  expect(
    facts(
      [60, 62, 64, 69, 74, 79, 85, 85, 79, 75, 66, 61],
      [8, 9, 12, 9, 3, 5, 1, 0, 6, 10, 10, 11],
    ),
  ).toEqual(['Warmest: July and August, 85°F.', 'Driest: August, 0 wet days.'])
  // an even climate, and four driest months, which nobody wants to read
  expect(
    facts(
      [84, 85, 86, 87, 88, 89, 89, 89, 88, 87, 86, 85],
      [4, 4, 4, 4, 9, 9, 9, 9, 9, 9, 9, 9],
    ),
  ).toEqual(['About the same all year, 84 to 89°F.'])
  expect(
    facts(
      [84, 84, 84, 84, 84, 84, 84, 84, 84, 84, 84, 84],
      [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    ),
  ).toEqual(['About the same all year, 84°F.', 'Driest: January, 1 wet day.'])
  // four equal highs in a year that is not even
  expect(
    facts(
      [40, 50, 60, 70, 80, 90, 90, 90, 90, 70, 60, 50],
      [5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6],
    ),
  ).toEqual(['Driest: January, February, and March, 5 wet days.'])
})

test('a district has its own name, and a step that repeats is shown once', () => {
  expect(shortName('Tokyo/Shinjuku')).toBe('Shinjuku')
  expect(shortName('Lisbon')).toBe('Lisbon')
  const tokyo = [
    { id: null, name: 'Asia' },
    { id: 'kanto', name: 'Kanto' },
    { id: 'tokyo-prefecture', name: 'Tokyo' },
    { id: 'tokyo', name: 'Tokyo' },
  ]
  expect(stepsAbove(tokyo).map(({ id }) => id)).toEqual([null, 'kanto'])
  expect(
    stepsAbove([...tokyo, { id: 'tokyo-shinjuku', name: 'Tokyo/Shinjuku' }]),
  ).toEqual([tokyo[0]!, tokyo[1]!, tokyo[3]!])
})

test('a town is named only when it is not the place itself', () => {
  const place = apiPlace('el-salvador')
  expect(climateSpot(place)).toBe('La Libertad')
  expect(climateSpot({ ...place, name: 'La Libertad' })).toBeUndefined()
  expect(climateSpot({ ...place, climate: null })).toBeUndefined()
})

test('missing weather has the API’s reason, and a limit only until it is over', () => {
  const now = Date.parse('2026-12-25T12:00:00Z')
  const resets = '2026-12-26T00:00:00Z'
  const place = (climate_reason?: unknown, climate_retry_at?: string) =>
    ({
      climate_status: 'unavailable',
      climate_reason,
      climate_retry_at,
    }) as Parameters<typeof whyNoneHasWeather>[0][number]
  const limited = place('daily_limit', resets)
  const seen = (at: number) => whyNoWeather(withoutPastLimit(limited, at))
  expect(seen(now)).toEqual({ reason: 'daily_limit', resets })
  expect(seen(Date.parse(resets))).toEqual({ reason: 'unknown' })
  expect(whyNoWeather(place('daily_limit'))).toEqual({
    reason: 'daily_limit',
  })
  expect(whyNoWeather(place('queued')).reason).toBe('queued')
  expect(whyNoWeather(place('failed')).reason).toBe('failed')
  expect(whyNoWeather(place('a new one')).reason).toBe('failed')
  expect(whyNoWeather(place()).reason).toBe('unknown')

  const all = (...places: ReturnType<typeof place>[]) =>
    whyNoneHasWeather(places).reason
  expect(all(place('queued'), place('queued'))).toBe('queued')
  expect(all(place('queued'), place('failed'))).toBe('unknown')
  expect(all(place('queued'), limited)).toBe('daily_limit')
  expect(
    all({ ...place(), climate_status: 'no_location' }, place('failed')),
  ).toBe('failed')

  const kept = {
    places: [{ place: { ...climbing.places[0]!.place, ...limited } }],
  }
  expect(withoutPastLimits(kept, now)).toEqual(kept)
  expect(
    withoutPastLimits(kept, Date.parse(resets)).places[0]!.place.climate_reason,
  ).toBeNull()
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
