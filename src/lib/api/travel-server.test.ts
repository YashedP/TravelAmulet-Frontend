import { afterEach, expect, mock, spyOn, test } from 'bun:test'

import { apiChanges } from '@/fixtures/travel/api-example'

await mock.module('server-only', () => ({}))
const { getNewestChange } = await import('./travel-server')

const reply = (answer: () => Promise<Response>) =>
  spyOn(globalThis, 'fetch').mockImplementation(
    answer as unknown as typeof fetch,
  )
afterEach(() => mock.restore())

test('the live line has the newest edit, and nothing when the API is away', async () => {
  const change = { ...apiChanges()[0]!, edited_at: new Date().toISOString() }
  reply(() => Promise.resolve(Response.json({ items: [change] })))
  expect((await getNewestChange())?.article).toBe(change.article)
  reply(() => Promise.reject(new TypeError('offline')))
  expect(await getNewestChange()).toBeUndefined()
  reply(() => Promise.resolve(new Response('busy', { status: 503 })))
  expect(await getNewestChange()).toBeUndefined()
})
