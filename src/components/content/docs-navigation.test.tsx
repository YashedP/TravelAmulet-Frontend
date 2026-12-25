import { expect, mock, test } from 'bun:test'
import { render, screen } from '@testing-library/react'

import type { DocPage } from '@/lib/api/types'

mock.module('next/navigation', () => ({
  usePathname: () => '/docs',
  useRouter: () => ({ push: mock(), replace: mock(), prefetch: mock() }),
  useSearchParams: () => new URLSearchParams(),
}))
const { DocsNavigation } = await import('./docs-navigation')

const page = (slug: string, children: DocPage[] = []) =>
  ({ title: `Page ${slug}`, slug, children }) as unknown as DocPage

test('one page needs no list; more are listed with the page that is open', () => {
  const { container, rerender } = render(
    <DocsNavigation tree={page('', [page('a')])} defaultPath="a" />,
  )
  expect(container.innerHTML).toBe('')
  rerender(
    <DocsNavigation
      tree={page('', [page('a'), page('b', [page('b/c')])])}
      defaultPath="a"
    />,
  )
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Page a',
    'Page b',
    'Page b/c',
  ])
  expect(
    screen.getByRole('link', { name: 'Page a' }).getAttribute('aria-current'),
  ).toBe('page')
})
