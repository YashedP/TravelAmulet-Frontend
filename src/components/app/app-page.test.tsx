import { expect, test } from 'bun:test'
import { render, screen } from '@testing-library/react'

import {
  AppPage,
  AppPageHeader,
  appPageClassName,
  type AppPageWidth,
} from '@/components/app/app-page'

const widths: Array<[AppPageWidth, string]> = [
  ['data', 'page'],
  ['workspace', 'page'],
  ['focused', 'narrow'],
]

test.each(widths)('applies the %s authenticated page width', (width, limit) => {
  render(
    <AppPage width={width} data-testid={`page-${width}`}>
      Content
    </AppPage>,
  )

  const page = screen.getByTestId(`page-${width}`)
  expect(page.dataset.appPageWidth).toBe(width)
  expect(page.className.split(' ')).toContain(limit)
  expect(page.className).toContain('stack')
})

test('merges page-specific layout classes without losing the width system', () => {
  const className = appPageClassName('focused', 'flex gap-8 py-8')

  expect(className).toContain('narrow')
  expect(className).toContain('flex')
  expect(className).toContain('gap-8')
  expect(className).toContain('py-8')
})

test('keeps primary workspace page headers on one shared rhythm', () => {
  render(
    <AppPageHeader
      title="Goals"
      description="Do something 100 times to master it"
      actions={<button type="button">Start New Goal</button>}
    />,
  )

  const header = screen.getByRole('banner')
  expect(header.hasAttribute('data-app-page-header')).toBe(true)
  expect(header.className).toContain('head')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Goals')
  expect(screen.getByText('Do something 100 times to master it')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Start New Goal' })).toBeTruthy()
})
