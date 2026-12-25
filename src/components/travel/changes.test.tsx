import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'bun:test'

import { apiChanges } from '@/fixtures/travel/api-example'
import type { ApiChange } from '@/lib/api/travel-types'

import { ChangesPage } from './changes'

const show = (items: ApiChange[], complete_since: string | null = null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChangesPage first={{ items, next_cursor: null, complete_since }} />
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

test('an empty list says so, and claims nothing', () => {
  show([])
  expect(title()).toBe('Recent changes')
  expect(screen.getByText('There are no edits to show yet.')).toBeDefined()
})
