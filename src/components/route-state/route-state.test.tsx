import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import * as navigation from 'next/navigation'
import { RouteError } from './route-error'
import { RouteLoading } from './route-loading'
import AppError from '@/app/(app)/error'
import AuthError from '@/app/(auth)/error'
import MarketingError from '@/app/(legal)/error'
import RootError from '@/app/error'
import NotFound from '@/app/not-found'
import { Saving } from '@/components/auth/saving'

let restorePathname: (() => void) | undefined
let restoreParams: (() => void) | undefined

afterEach(() => {
  restoreParams?.()
  restoreParams = undefined
  restorePathname?.()
  restorePathname = undefined
})

function at(pathname: string, content: React.ReactNode) {
  const pathnameSpy = spyOn(navigation, 'usePathname').mockReturnValue(pathname)
  restorePathname = () => pathnameSpy.mockRestore()
  return renderInApp(content)
}

/** The frame reads the session, so it needs a query client. */
function renderInApp(content: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, enabled: false } },
  })
  return render(content, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

describe('route loading', () => {
  test('app loading stands in the site frame once, without account data', () => {
    const { rerender } = at('/app/trips', <RouteLoading label="Loading app" />)
    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    // no session has been read, so there are no account links yet
    expect(nav.queryByRole('link', { name: 'Saved trips' })).toBeNull()
    expect(nav.getByRole('link', { name: 'How it works' })).toBeTruthy()
    expect(screen.getAllByRole('main').length).toBe(1)
    rerender(<RouteLoading label="Loading app" surface="content" />)
    expect(screen.getByLabelText('Loading app')).toBeTruthy()
    expect(screen.queryByRole('banner')).toBeNull()
  })
  test('default loading holds the public reading column', () => {
    const { container } = renderInApp(<RouteLoading />)
    const region = screen.getByLabelText('Loading')
    expect(region.className).toBe('read')
    expect(region.getAttribute('aria-busy')).toBe('true')
    expect(container.querySelectorAll('.read .sk').length).toBe(4)
  })
  test.each([
    ['/app/trips', 'Saved trips'],
    ['/app/trips/trip-1', 'Saved trips'],
    ['/app/settings', 'Account'],
  ] as const)('app loading at %s keeps the page title', (path, title) => {
    at(path, <RouteLoading label="Loading app" />)
    const region = screen.getByLabelText('Loading app')
    expect(region.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title)
  })
  test('auth loading on /auth is the email screen with its fixed words', () => {
    const { container } = at('/auth', <RouteLoading label="Checking session" />)
    const status = screen.getByRole('status', { name: 'Checking session' })
    expect(status.className).toBe('entry')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
    expect(
      screen.getByText('New here? The code also creates your account.'),
    ).toBeTruthy()
    expect(container.querySelectorAll('.oauth .skel').length).toBe(2)
    expect(container.querySelector('input, button')).toBeNull()
  })
  test('its link waits for the address, which may name an answer to save', () => {
    const loading = <RouteLoading label="Checking session" />
    const { rerender } = at('/auth', loading)
    const link = { name: 'Sign in with password instead' }
    expect(screen.getByText(link.name)).toBeTruthy()
    expect(screen.queryByRole('link', link)).toBeNull()
    const params = spyOn(navigation, 'useSearchParams').mockReturnValue(
      new URLSearchParams('save=ans_lakes') as never,
    )
    restoreParams = () => params.mockRestore()
    rerender(<Saving>{loading}</Saving>)
    expect(screen.getByRole('link', link).getAttribute('href')).toBe(
      '/auth/password?save=ans_lakes',
    )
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
      'This page could not be loaded',
    )
    expect(
      screen.getByText('Something went wrong on our side. Try again.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })
  test('an error inside a layout draws no second frame', () => {
    at('/app/trips', <RouteError retry={() => undefined} surface="content" />)
    expect(screen.queryByRole('banner')).toBeNull()
  })

  test.each([
    [
      RootError,
      'This page could not be loaded',
      'Something went wrong on our side. Try again.',
    ],
    [
      MarketingError,
      'This page could not be loaded',
      'Our server did not answer. It is usually back within a minute.',
    ],
    [
      AuthError,
      'This page could not be loaded',
      'Our server did not answer. It is usually back within a minute.',
    ],
    [
      AppError,
      'This page could not be loaded',
      'Our server did not answer. It is usually back within a minute.',
    ],
  ] as const)(
    'boundary preserves its copy and reset callback: %s',
    (Boundary, title, description) => {
      const retry = mock()
      at(
        Boundary === AppError ? '/app/trips' : '/',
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

test('not found says so and leads back to the question box', () => {
  renderInApp(<NotFound />)
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Back to the question box' })
      .getAttribute('href'),
  ).toBe('/')
})
