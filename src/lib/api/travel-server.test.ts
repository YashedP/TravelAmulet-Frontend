import { afterEach, expect, mock, spyOn, test } from 'bun:test'

import { apiChanges } from '@/fixtures/travel/api-example'

await mock.module('server-only', () => ({}))
const { getLatestChanges, getNewestChange } = await import('./travel-server')

const reply = (answer: () => Promise<Response>) =>
  spyOn(globalThis, 'fetch').mockImplementation(
    answer as unknown as typeof fetch,
  )
afterEach(() => mock.restore())

test('the live line has the newest edit, and nothing when the API is away', async () => {
  const change = { ...apiChanges()[0]!, edited_at: new Date().toISOString() }
  const fetched = reply(() =>
    Promise.resolve(Response.json({ items: [change] })),
  )
  const limit = spyOn(AbortSignal, 'timeout')
  expect((await getNewestChange())?.article).toBe(change.article)
  expect(limit).toHaveBeenLastCalledWith(1000)
  const [url, options] = fetched.mock.calls[0]!
  expect(String(url)).toEndWith('/changes?limit=1')
  expect(options?.cache).toBe('no-store')
  reply(() => Promise.reject(new TypeError('offline')))
  expect(await getNewestChange()).toBeUndefined()
  reply(() => Promise.resolve(new Response('busy', { status: 503 })))
  expect(await getNewestChange()).toBeUndefined()
})

test('the changes are read fresh, and from the kept reply when that fails', async () => {
  const kept = { items: apiChanges(), next_cursor: null, complete_since: null }
  const fetched = reply(() => Promise.resolve(Response.json(kept)))
  const limit = spyOn(AbortSignal, 'timeout')
  await getLatestChanges()
  // a slow reply is worth less than the kept one
  expect(limit).toHaveBeenLastCalledWith(2000)
  expect(fetched.mock.calls.map(([, options]) => options?.cache)).toEqual([
    'no-store',
  ])
  fetched.mockClear()
  fetched.mockImplementationOnce((() =>
    Promise.reject(new TypeError('offline'))) as unknown as typeof fetch)
  expect((await getLatestChanges()).items).toHaveLength(kept.items.length)
  expect(fetched.mock.calls.map(([, options]) => options?.cache)).toEqual([
    'no-store',
    undefined,
  ])
})
