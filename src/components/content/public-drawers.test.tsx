import { expect, mock, test } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { forwardRef, type ComponentPropsWithoutRef } from 'react'

import type { DocPage } from '@/lib/api/types'

mock.module('next/navigation', () => ({
  usePathname: () => '/docs/getting-started',
  useRouter: () => ({ push: mock(), replace: mock(), prefetch: mock() }),
  useSearchParams: () => new URLSearchParams(),
}))
mock.module('next/link', () => ({
  default: forwardRef<
    HTMLAnchorElement,
    ComponentPropsWithoutRef<'a'> & { prefetch?: boolean }
  >(function TestLink(props, ref) {
    const { prefetch, ...anchorProps } = props
    return <a ref={ref} data-prefetch={String(prefetch)} {...anchorProps} />
  }),
}))

const { PublicNavbar } = await import('@/components/marketing/public-navbar')
const { DocsMobileNav } = await import('./docs-mobile-nav')

const tree = {
  title: 'Documentation',
  slug: '',
  path: '',
  order: 0,
  description: '',
  html_content: '',
  headings: [],
  children: [
    {
      title: 'Introduction',
      slug: 'introduction',
      path: 'introduction.md',
      order: 10,
      description: '',
      html_content: '',
      headings: [],
      children: [],
    },
    {
      title: 'Getting Started',
      slug: 'getting-started',
      path: 'getting-started.md',
      order: 50,
      description: '',
      html_content: '',
      headings: [],
      children: [],
    },
  ],
} satisfies DocPage

test('the navbar action follows the session with the boundary prefetch rule', () => {
  const { rerender } = render(<PublicNavbar />)
  const action = () =>
    document.querySelector<HTMLAnchorElement>('.pnav-act > a.btn')!
  // nobody can sign in, so nothing leads there
  expect(action()).toBeNull()
  rerender(<PublicNavbar signInOpen />)
  expect(action().textContent).toBe('Sign in')
  expect(action().getAttribute('href')).toBe('/auth')
  expect(action().dataset.prefetch).toBe('false')
  rerender(<PublicNavbar isAuthenticated />)
  expect(action().textContent).toBe('Saved trips')
  expect(action().getAttribute('href')).toBe('/app/trips')
  rerender(<PublicNavbar isAuthenticated requiresOnboarding />)
  expect(action().textContent).toBe('Saved trips')
  expect(action().getAttribute('href')).toBe('/auth/onboarding')
})

test('the phone navigation is a shared sheet dialog that closes on Escape and on a link', () => {
  render(<PublicNavbar />)
  const open = screen.getByRole('button', { name: 'Open navigation' })
  fireEvent.click(open)
  const dialog = screen.getByRole('dialog', { name: 'Navigation' })
  expect(dialog.getAttribute('data-slot')).toBe('sheet-content')
  expect(dialog.querySelector('.pdrawer')).not.toBeNull()
  expect(document.activeElement?.textContent).toBe('How it works')
  expect(
    screen
      .getByRole('link', { name: 'Documentation' })
      .getAttribute('aria-current'),
  ).toBe('page')
  expect(screen.getByRole('link', { name: 'API Documentation' })).toBeTruthy()
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(open)
  fireEvent.click(screen.getByRole('link', { name: 'API Documentation' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('the docs list opens as a left sheet and closes when a document is chosen', () => {
  render(
    <DocsMobileNav
      tree={tree}
      currentPath="getting-started"
      apiDocsUrl="http://api.example.com/docs/api/"
    />,
  )
  const open = screen.getByRole('button', {
    name: 'Browse documentation pages',
  })
  fireEvent.click(open)
  const dialog = screen.getByRole('dialog', {
    name: 'Documentation navigation',
  })
  expect(dialog.getAttribute('data-side')).toBe('left')
  expect(
    screen
      .getByRole('link', { name: 'Getting Started' })
      .getAttribute('aria-current'),
  ).toBe('page')
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(open)
  fireEvent.click(screen.getByRole('link', { name: 'Introduction' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})
