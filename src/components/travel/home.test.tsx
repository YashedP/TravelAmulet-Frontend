import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { render, screen } from '@testing-library/react'
import * as navigation from 'next/navigation'

import { getAnswer } from '@/fixtures/travel'
import {
  apiAnswer,
  apiFeatured,
  apiSearchOnly,
} from '@/fixtures/travel/api-example'
import { exampleOf, type Example } from '@/lib/travel/example'

import { Home } from './home'

const climbing = getAnswer('climbing')!
const at = '2026-12-24T23:03:35Z'

let restore = () => {}
beforeEach(() => {
  const router = spyOn(navigation, 'useRouter').mockReturnValue({
    push: mock(),
  } as unknown as ReturnType<typeof navigation.useRouter>)
  restore = () => router.mockRestore()
})
afterEach(() => restore())

const show = (example: Example | null) =>
  render(
    <Home places={apiFeatured()} changes={[]} example={example} month={11} />,
  )

test('without an example the year stands beside the box, and all is there', () => {
  const { container } = show(null)
  expect(screen.queryByText('A real answer')).toBeNull()
  expect(container.querySelector('.ta-home .ta-year')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Ask' })).toBeDefined()
})

test('a search answer shows the guide’s sentences and the day it was asked', () => {
  const answer = apiSearchOnly(climbing, 'model_unavailable')
  const { container } = show(
    exampleOf({ ...answer, month: null, generated_at: at }),
  )
  expect(container.querySelectorAll('blockquote')).toHaveLength(3)
  expect(screen.getByText('Asked on December 24, 2026')).toBeDefined()
  // a question without a month gets the page's own
  expect(screen.getAllByText(/^December/, { selector: 'b' })).toHaveLength(3)
  expect(container.querySelector('.ta-home .ta-year')).toBeNull()
  expect(container.querySelector('.ta-year')).not.toBeNull()
})

test('a written answer shows its opening, and its claims open nothing', () => {
  const { container } = show(
    exampleOf({ ...apiAnswer(climbing), generated_at: at }),
  )
  expect(screen.getByText(/^Ton Sai fits best\./)).toBeDefined()
  expect(container.querySelectorAll('.ta-claim, blockquote')).toHaveLength(0)
  expect(
    screen.getByRole('link', { name: 'See all 5 places' }).getAttribute('href'),
  ).toBe('/answer?id=ans_climbing')
})
