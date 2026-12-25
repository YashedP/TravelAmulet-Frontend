import { QueryClient } from '@tanstack/react-query'
import { afterEach, expect, test } from 'bun:test'

import { clearAuthenticatedSession } from '@/lib/api/session'

import {
  answerIdIn,
  authPath,
  clearAnswerToSave,
  isAnswerToSave,
  noteAnswerToSave,
} from './routes'

afterEach(clearAnswerToSave)

test('an answer waits to be saved for a minute at most', () => {
  noteAnswerToSave('ans_lakes')
  expect(isAnswerToSave('ans_lakes')).toBe(true)
  expect(isAnswerToSave('ans_other')).toBe(false)
  expect(isAnswerToSave(undefined)).toBe(false)
  expect(isAnswerToSave('ans_lakes', Date.now() + 50_000)).toBe(true)
  expect(isAnswerToSave('ans_lakes', Date.now() + 60_000)).toBe(false)
})

test('signing out forgets the answer to save', () => {
  noteAnswerToSave('ans_lakes')
  clearAuthenticatedSession(new QueryClient())
  expect(isAnswerToSave('ans_lakes')).toBe(false)
})

test('only an id joins the address of a sign-in page', () => {
  const id = '261be449-fa41-4972-a19c-d5786c45f17d'
  expect(answerIdIn(id)).toBe(id)
  for (const value of ['https://example.com', '//x', '../app', 'a b', '', null])
    expect(answerIdIn(value)).toBeUndefined()
  expect(authPath('/auth', id)).toBe(`/auth?save=${id}`)
  expect(authPath('/auth', undefined)).toBe('/auth')
})
