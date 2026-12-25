import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test'

import { markSaveAfterSignIn, takeSaveAfterSignIn } from './save-marker'

const answer = '261be449-fa41-4972-a19c-d5786c45f17d'

beforeEach(() => window.sessionStorage.clear())
afterEach(() => setSystemTime())

test('a sign-in that began here is good once, for its own answer', () => {
  markSaveAfterSignIn(answer.toUpperCase())
  expect(takeSaveAfterSignIn(answer)).toBe(true)
  expect(takeSaveAfterSignIn(answer)).toBe(false)
})

test('another answer is refused, and uses the marker up', () => {
  markSaveAfterSignIn(answer)
  expect(takeSaveAfterSignIn('88578d06-c9d7-4e8c-b034-9566c6291fd9')).toBe(
    false,
  )
  expect(takeSaveAfterSignIn(answer)).toBe(false)
})

test('a sign-in without an answer forgets the one before it', () => {
  markSaveAfterSignIn(answer)
  markSaveAfterSignIn(undefined)
  expect(takeSaveAfterSignIn(answer)).toBe(false)
  markSaveAfterSignIn(answer)
  expect(takeSaveAfterSignIn(undefined)).toBe(false)
  expect(window.sessionStorage.length).toBe(0)
})

test('it counts for ten minutes', () => {
  const start = Date.now()
  markSaveAfterSignIn(answer)
  setSystemTime(start + 9 * 60_000)
  expect(takeSaveAfterSignIn(answer)).toBe(true)
  markSaveAfterSignIn(answer)
  setSystemTime(start + 20 * 60_000)
  expect(takeSaveAfterSignIn(answer)).toBe(false)
})

test.each(['', 'yes', 'null', '[]', '{"id":"x"}', `{"id":"${answer}"}`])(
  'what is not a marker is refused: %s',
  (stored) => {
    window.sessionStorage.setItem('travelamulet_save_after_sign_in', stored)
    expect(takeSaveAfterSignIn(answer)).toBe(false)
    expect(window.sessionStorage.length).toBe(0)
  },
)
