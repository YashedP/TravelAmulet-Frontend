import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'bun:test'

import { apiChanges } from '@/fixtures/travel/api-example'

import { HowItWorks } from './how-it-works'

const newest = apiChanges()[0]!
const live = () => document.querySelector('.ta-live')?.textContent

test('the page opens with the newest edit, and is whole without it', () => {
  const { unmount } = render(<HowItWorks newest={newest} />)
  expect(live()).toMatch(
    /^Newest edit in search: Baku, 5:34 AM UTC, 11\ss after the edit\.$/,
  )
  unmount()
  render(<HowItWorks />)
  expect(live()).toBeUndefined()
  expect(screen.getByRole('heading', { level: 1 })).toBeDefined()
})

test('an unknown delay is left out, and a long one is told', () => {
  const { unmount } = render(
    <HowItWorks newest={{ ...newest, searchable_at: null }} />,
  )
  expect(live()).toBe('Newest edit in search: Baku, 5:34 AM UTC.')
  unmount()
  render(
    <HowItWorks
      newest={{ ...newest, searchable_at: '2026-12-25T06:02:10Z' }}
    />,
  )
  expect(live()).toMatch(/27\smin after the edit\.$/)
})

test('each of the three numbers has its limits and its report beside it', () => {
  render(<HowItWorks />)
  const numbers = within(
    screen.getByRole('list', { name: 'Measured' }),
  ).getAllByRole('listitem')
  const limits = [/68% and 93%/, /61 edits .* quiet hours/, /3 of 65 visits/]
  expect(numbers).toHaveLength(limits.length)
  numbers.forEach((number, at) => {
    expect(number.textContent).toMatch(limits[at]!)
    expect(within(number).getByRole('link').getAttribute('href')).toMatch(
      /\/docs\/[a-z-]+\.md$/,
    )
  })
})
