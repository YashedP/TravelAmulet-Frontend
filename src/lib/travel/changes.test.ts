import { expect, test } from 'bun:test'

import type { ApiChange } from '@/lib/api/travel-types'

import {
  firstChanges,
  formatDelay,
  isBot,
  isFast,
  searchDelay,
} from './changes'

const edit = (over: Partial<ApiChange> = {}): ApiChange => ({
  id: 'rev-1',
  article: 'Zamami',
  place_id: 'zamami',
  section: null,
  note: null,
  bytes: 1,
  edited_at: '2026-12-25T05:00:00Z',
  url: 'https://en.wikivoyage.org/w/index.php?diff=1',
  ...over,
})
const after = (seconds: number) =>
  edit({
    searchable_at: new Date(
      Date.parse('2026-12-25T05:00:00Z') + seconds * 1000,
    ).toISOString(),
  })

test('a delay is told in seconds, minutes and hours, and never below a second', () => {
  expect(searchDelay(edit())).toBeNull()
  expect(searchDelay(edit({ searchable_at: null }))).toBeNull()
  expect(searchDelay(after(7.4))).toBe(7)
  expect(searchDelay(after(0))).toBe(1)
  expect(
    [1, 119, 120, 600, 7170, 9000]
      .map(formatDelay)
      .map((words) => words.replace('\u00a0', ' ')),
  ).toEqual(['1 s', '119 s', '2 min', '10 min', '2 h', '3 h'])
})

test('seconds are claimed only for an edit that took seconds', () => {
  expect(isFast(after(16))).toBe(true)
  expect(isFast(after(660))).toBe(false)
  expect(isFast(edit())).toBe(false)
})

test('a bot is one that the API or, without the field, the note names', () => {
  const note = 'Rescuing 0 sources and tagging 1 as dead. #IABot (v2.0.9.8)'
  expect(isBot(edit({ bot: true }))).toBe(true)
  expect(isBot(edit({ note }))).toBe(true)
  // nobody knows, so it is not hidden
  expect(isBot(edit({ note, bot: null }))).toBe(false)
  expect(isBot(edit({ bot: false }))).toBe(false)
})

test('the first rows count people, with the bot edits between them', () => {
  const bot = edit({ bot: true })
  const items = [bot, edit(), bot, edit(), bot, edit(), bot]
  expect(firstChanges(items, 2)).toHaveLength(5)
  expect(firstChanges(items, 3)).toHaveLength(7)
  expect(firstChanges([], 3)).toEqual([])
})
