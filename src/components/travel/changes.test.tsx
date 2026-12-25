import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, spyOn, test } from 'bun:test'

import { apiChanges } from '@/fixtures/travel/api-example'
import { createQueryClient } from '@/lib/api/query-client'
import type { ApiChange } from '@/lib/api/travel-types'

import { ChangesPage } from './changes'

const show = (
  items: ApiChange[],
  complete_since: string | null = null,
  next_cursor: string | null = null,
) =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ChangesPage first={{ items, next_cursor, complete_since }} />
    </QueryClientProvider>,
  )
const title = () => screen.getByRole('heading', { level: 1 }).textContent

test('the title claims seconds only when the newest edit took seconds', () => {
  const [newest, ...rest] = apiChanges()
  const slow = { ...newest!, searchable_at: '2026-12-25T06:02:10Z' }
  const { container } = show([slow, ...rest])
  expect(title()).toBe('Recent changes')
  // and the slow one is said, not hidden
  expect(container.querySelector('.ta-lead')!.textContent).toMatch(
    /in search 27\smin later\.$/,
  )
})

test('without the newer fields the page tells no delay and still folds the bot', () => {
  const { container } = show(
    apiChanges().map((change) => ({
      ...change,
      searchable_at: undefined,
      bot: undefined,
    })),
  )
  expect(title()).toBe('Recent changes')
  expect(container.textContent).not.toMatch(/\slater/)
  expect(screen.getByText('3 edits by a link-checking bot')).toBeDefined()
})

test('twenty edits by people come first, and the rest without asking the API', () => {
  const [person] = apiChanges().filter(({ bot }) => bot === false)
  const { container } = show(
    Array.from({ length: 30 }, (_, at) => ({ ...person!, id: `rev-${at}` })),
  )
  const rows = () => container.querySelectorAll('tbody tr').length
  expect(rows()).toBe(20)
  fireEvent.click(screen.getByRole('button', { name: 'Show older changes' }))
  expect(rows()).toBe(30)
  expect(
    screen.queryByRole('button', { name: 'Show older changes' }),
  ).toBeNull()
})

test('a second try after a failed one shows twenty more, not forty', async () => {
  const [person] = apiChanges().filter(({ bot }) => bot === false)
  const people = (count: number, name: string) =>
    Array.from({ length: count }, (_, at) => ({
      ...person!,
      id: `${name}-${at}`,
    }))
  const older = { items: people(50, 'older'), next_cursor: null }
  const fetched = spyOn(globalThis, 'fetch')
    .mockImplementationOnce((() =>
      Promise.reject(new TypeError('offline'))) as unknown as typeof fetch)
    .mockImplementationOnce((() =>
      Promise.resolve(
        Response.json({ ...older, complete_since: null }),
      )) as unknown as typeof fetch)
  try {
    const { container } = show(people(20, 'first'), null, 'next')
    const rows = () => container.querySelectorAll('tbody tr').length
    const more = () =>
      fireEvent.click(
        screen.getByRole('button', { name: 'Show older changes' }),
      )
    more()
    await screen.findByRole('alert')
    expect(rows()).toBe(20)
    more()
    await waitFor(() => expect(rows()).toBe(40))
  } finally {
    fetched.mockRestore()
  }
})

test('an empty list says so, and claims nothing', () => {
  show([])
  expect(title()).toBe('Recent changes')
  expect(screen.getByText('There are no edits to show yet.')).toBeDefined()
})
