import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { fireEvent, render, screen, within } from '@testing-library/react'
import * as navigation from 'next/navigation'
import { RouteError } from './route-error'
import { RouteLoading } from './route-loading'
import { RouteState } from './route-state'
import AppError from '@/app/(system)/(app)/error'
import AuthError from '@/app/(system)/(auth)/error'
import MarketingError from '@/app/(system)/(legal)/error'
import RootError from '@/app/(system)/error'
import NotFound from '@/app/(system)/not-found'

let restorePathname: (() => void) | undefined

afterEach(() => {
  restorePathname?.()
  restorePathname = undefined
})

function at(pathname: string, content: React.ReactNode) {
  const pathnameSpy = spyOn(navigation, 'usePathname').mockReturnValue(pathname)
  restorePathname = () => pathnameSpy.mockRestore()
  return render(content)
}

describe('route loading', () => {
  test('the pending sidebar shows navigation without account data', () => {
    const { container } = at(
      '/app/dashboard',
      <RouteLoading label="Loading app" />,
    )
    const sidebar = screen.getByRole('complementary', { name: 'Sidebar' })
    const nav = within(sidebar)
    expect(nav.getByText('Overview')).toBeTruthy()
    expect(nav.getByText('Account')).toBeTruthy()
    for (const [name, href] of [
      ['Dashboard', '/app/dashboard'],
      ['Goals', '/app/goals'],
      ['Settings', '/app/settings'],
    ]) {
      expect(nav.getByRole('link', { name }).getAttribute('href')).toBe(href)
    }
    expect(
      nav.getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current'),
    ).toBe('page')
    expect(nav.queryByRole('link', { name: 'Billing' })).toBeNull()
    expect(nav.queryByRole('button', { name: 'Sign out' })).toBeNull()
    const account = container.querySelector('.sk-user')
    expect(account?.getAttribute('aria-hidden')).toBe('true')
    expect(account?.textContent).toBe('')
    expect(account?.querySelector('.avatar')?.textContent).toBe('')
  })
  test('the app segment keeps its label without adding a second frame', () => {
    const { container } = at(
      '/app/dashboard',
      <RouteLoading label="Loading app" surface="content" />,
    )
    expect(screen.getByLabelText('Loading app')).toBeTruthy()
    expect(container.querySelector('.app')).toBeNull()
  })
  test('default loading holds the public reading column', () => {
    const { container } = render(<RouteLoading />)
    const region = screen.getByLabelText('Loading')
    expect(region.className).toBe('read')
    expect(region.getAttribute('aria-busy')).toBe('true')
    expect(container.querySelectorAll('.read .sk').length).toBe(4)
  })
  test.each([
    ['/app/dashboard', 'Dashboard', 'Welcome to your dashboard', 'data'],
    ['/app/goals', 'Law of 100', 'Do something 100 times to master it', 'data'],
    ['/app/settings', 'Settings', null, 'focused'],
    [
      '/app/billing',
      'Billing',
      'Manage your subscription and billing',
      'focused',
    ],
  ] as const)(
    'app loading at %s keeps the page header at its width',
    (path, title, description, width) => {
      const { container } = at(path, <RouteLoading label="Loading app" />)
      const region = screen.getByLabelText('Loading app')
      expect(region.getAttribute('aria-busy')).toBe('true')
      expect(region.dataset.appPageWidth).toBe(width)
      expect(region.classList.contains('narrow')).toBe(width === 'focused')
      expect(region.classList.contains('pg-settings')).toBe(
        title === 'Settings',
      )
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title)
      if (description) expect(screen.getByText(description)).toBeTruthy()
      else expect(container.querySelector('.head p')).toBeNull()
      expect(container.querySelector('.sk-user')).toBeTruthy()
    },
  )
  test('app loading for one item draws no title of its own', () => {
    at('/app/goals/goal-1', <RouteLoading label="Loading app" />)
    const region = screen.getByLabelText('Loading app')
    expect(region.dataset.appPageWidth).toBe('focused')
    expect(region.classList.contains('narrow')).toBe(true)
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })
  test('auth loading on /auth is the email screen with its fixed words', () => {
    const { container } = at('/auth', <RouteLoading label="Checking session" />)
    const status = screen.getByRole('status', { name: 'Checking session' })
    expect(status.className).toBe('entry')
    expect(screen.getByRole('heading', { name: 'Welcome' })).toBeTruthy()
    expect(screen.getByText('Sign in or create your account')).toBeTruthy()
    expect(container.querySelectorAll('.oauth .skel').length).toBe(2)
    expect(container.querySelector('input, button')).toBeNull()
    expect(
      screen
        .getByRole('link', { name: 'Sign in with password instead' })
        .getAttribute('href'),
    ).toBe('/auth/password')
  })
  test('auth loading holds the email panel and public loading the reading column', () => {
    const { rerender, container } = at(
      '/auth/password',
      <RouteLoading label="Checking session" />,
    )
    expect(
      screen.getByRole('status', { name: 'Checking session' }),
    ).toBeTruthy()
    expect(container.querySelector('.entry .ld')).toBeTruthy()
    rerender(<RouteLoading label="Loading public page" />)
    expect(screen.getByLabelText('Loading public page').className).toBe('read')
    expect(container.querySelectorAll('.read .sk').length).toBe(4)
  })
})

describe('route errors', () => {
  test('retains exact default copy and calls the existing retry once', () => {
    const retry = mock()
    at('/', <RouteError retry={retry} />)
    expect(screen.getByRole('alert').textContent).toContain(
      'Something went wrong',
    )
    expect(
      screen.getByText('The page could not be loaded. Please try again.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })
  test('an in-app session failure keeps its route title and unknown frame', () => {
    const retry = mock()
    const { container } = at(
      '/app/settings',
      <RouteError
        retry={retry}
        title="Session check failed"
        description="Your session could not be checked. Please try again."
      />,
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain(
      'Session check failed',
    )
    expect(container.querySelector('.sk-user')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })
  test.each([
    ['/app/dashboard', 'Dashboard', 'Welcome to your dashboard', false],
    ['/app/goals', 'Law of 100', 'Do something 100 times to master it', false],
    ['/app/settings', 'Settings', null, true],
    ['/app/billing', 'Billing', 'Manage your subscription and billing', true],
  ] as const)(
    'retains the static page header and width at %s',
    (path, title, description, narrow) => {
      const { container } = at(
        path,
        <RouteError retry={() => undefined} surface="content" />,
      )
      expect(
        screen.getByRole('heading', { level: 1, name: title }),
      ).toBeTruthy()
      if (description) expect(screen.getByText(description)).toBeTruthy()
      else expect(container.querySelector('.head p')).toBeNull()
      expect(
        container.querySelector('.page')?.classList.contains('narrow'),
      ).toBe(narrow)
      expect(container.querySelector('.app')).toBeNull()
    },
  )

  test.each([
    [
      RootError,
      'Something went wrong',
      'The page could not be loaded. Please try again.',
    ],
    [
      MarketingError,
      'This page could not load',
      'Refresh the page or try again in a moment.',
    ],
    [
      AuthError,
      'Authentication page could not load',
      'The session check did not complete. Try again when the backend is available.',
    ],
    [
      AppError,
      'App could not load',
      'The protected session check did not complete. Try again when the backend is available.',
    ],
  ] as const)(
    'boundary preserves its copy and reset callback: %s',
    (Boundary, title, description) => {
      const retry = mock()
      at(
        Boundary === AppError ? '/app/dashboard' : '/',
        <Boundary
          error={Object.assign(new Error('failure'), {
            digest: 'existing-digest',
          })}
          retry={retry}
        />,
      )
      expect(screen.getByRole('heading', { name: title })).toBeTruthy()
      expect(screen.getByText(description)).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
      expect(retry).toHaveBeenCalledTimes(1)
      expect(screen.getAllByRole('button').length).toBe(1)
    },
  )
})

test('not found preserves its code, exact sentence and home destination', () => {
  render(<NotFound />)
  expect(screen.getByText('404')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Page Not Found' })).toBeTruthy()
  expect(
    screen.getByText('The page you are looking for does not exist.'),
  ).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'Back to Home' }).getAttribute('href'),
  ).toBe('/')
})

test('generic route state retains an optional eyebrow and action', () => {
  const { rerender } = render(
    <RouteState
      eyebrow="404"
      title="Page Not Found"
      description="The page you are looking for does not exist."
    />,
  )
  expect(screen.getByText('404')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Back to Home' })).toBeNull()
  rerender(
    <RouteState
      title="Page Not Found"
      description="The page you are looking for does not exist."
      action={{ label: 'Back to Home', href: '/' }}
    />,
  )
  expect(screen.queryByText('404')).toBeNull()
  expect(screen.getByRole('link', { name: 'Back to Home' })).toBeTruthy()
})
