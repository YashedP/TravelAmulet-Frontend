import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { accountQueryKeys } from '@/lib/api/account'
import type { SessionResponse } from '@/lib/api/types'

import { AvatarCard } from './avatar-card'

const originalFetch = globalThis.fetch
const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

beforeEach(() => {
  URL.createObjectURL = mock(() => 'blob:avatar-preview')
  URL.revokeObjectURL = mock(() => undefined)
})

afterEach(() => {
  globalThis.fetch = originalFetch
  URL.createObjectURL = originalCreateObjectURL
  URL.revokeObjectURL = originalRevokeObjectURL
})

test('opens the file input through Choose image and shows the chosen file name', async () => {
  const user = userEvent.setup()
  await openAvatar(user)
  const input = screen.getByLabelText<HTMLInputElement>('Choose image')
  const nativeClick = input.click.bind(input)
  const click = mock(nativeClick)
  input.click = click

  expect(input.hidden).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Choose image' }))
  expect(click).toHaveBeenCalledTimes(1)

  const file = new File(['image'], 'avatar.png', { type: 'image/png' })
  await user.upload(input, file)

  expect(input.files?.[0]).toBe(file)
  expect(screen.getByText('avatar.png')).toBeTruthy()
  expect(uploadButton().disabled).toBe(false)
  expect(URL.createObjectURL).toHaveBeenCalledWith(file)
})

test('keeps invalid file feedback inline and prevents uploading it', async () => {
  const fetchMock = mock()
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup({ applyAccept: false })
  await openAvatar(user)

  await user.upload(
    screen.getByLabelText('Choose image'),
    new File(['text'], 'avatar.txt', { type: 'text/plain' }),
  )

  expect(screen.getByRole('alert').textContent).toContain(
    'Choose a JPEG, PNG, or WebP image.',
  )
  expect(uploadButton().disabled).toBe(true)
  expect(fetchMock).not.toHaveBeenCalled()
  expect(URL.createObjectURL).not.toHaveBeenCalled()
})

test('uploads once while pending, resets selection, and refreshes the avatar version', async () => {
  const request = Promise.withResolvers<Response>()
  const fetchMock = mock(() => request.promise)
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  const { queryClient } = await openAvatar(user)
  const input = screen.getByLabelText<HTMLInputElement>('Choose image')

  await user.upload(
    input,
    new File(['image'], 'avatar.png', { type: 'image/png' }),
  )
  await user.click(uploadButton())
  const pending = await screen.findByRole<HTMLButtonElement>('button', {
    name: 'Uploading...',
  })
  expect(pending.disabled).toBe(true)
  await user.click(pending)
  expect(fetchMock).toHaveBeenCalledTimes(1)

  const [, options] = fetchMock.mock.calls[0] as unknown as [
    RequestInfo | URL,
    RequestInit,
  ]
  expect(options.method).toBe('POST')
  expect(new Headers(options.headers).get('X-CSRF-Token')).toBe('csrf-token')
  expect((options.body as FormData).get('avatar')).toBeTruthy()

  request.resolve(new Response(null, { status: 204 }))
  await waitFor(() => {
    // done: the window closes, and opened again it starts afresh
    expect(screen.queryByRole('dialog') === null).toBe(true)
    expect(
      queryClient.getQueryData(accountQueryKeys.avatarVersion('user-1')),
    ).toEqual(expect.any(Number))
  })
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar-preview')
  await user.click(screen.getByRole('button', { name: 'Change avatar' }))
  expect(uploadButton().disabled).toBe(true)
  expect(screen.queryByText('avatar.png') === null).toBe(true)
})

test('the window stays open while an upload is under way, and keeps its error', async () => {
  const request = Promise.withResolvers<Response>()
  globalThis.fetch = mock(() => request.promise) as unknown as typeof fetch
  const user = userEvent.setup()
  await openAvatar(user)
  await user.upload(
    screen.getByLabelText('Choose image'),
    new File(['image'], 'avatar.png', { type: 'image/png' }),
  )
  await user.click(uploadButton())
  await screen.findByRole('button', { name: 'Uploading...' })
  await user.keyboard('{Escape}')
  const dialog = screen.getByRole('dialog', { name: 'Change avatar' })
  request.resolve(
    Response.json(
      { type: 'about:blank', title: 'Too large', status: 413, code: 'large' },
      { status: 413, headers: { 'content-type': 'application/problem+json' } },
    ),
  )
  expect(await within(dialog).findByRole('alert')).toBeTruthy()
  // the picture is still chosen, so it can be sent again
  expect(uploadButton().disabled).toBe(false)
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog') === null).toBe(true))
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar-preview')
})

test('requires confirmation before removing and keeps removal disabled while pending', async () => {
  const request = Promise.withResolvers<Response>()
  const fetchMock = mock(() => request.promise)
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  const { queryClient } = await openAvatar(user)

  await user.click(screen.getByRole('button', { name: 'Remove avatar' }))
  const dialog = screen.getByRole('alertdialog')
  expect(dialog).toBeTruthy()
  expect(fetchMock).not.toHaveBeenCalled()
  await user.click(within(dialog).getByRole('button', { name: /^Remove$/ }))
  const pending = await within(dialog).findByRole<HTMLButtonElement>('button', {
    name: 'Removing...',
  })
  expect(pending.disabled).toBe(true)
  await user.click(pending)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [, options] = fetchMock.mock.calls[0] as unknown as [
    RequestInfo | URL,
    RequestInit,
  ]
  expect(options.method).toBe('DELETE')
  expect(new Headers(options.headers).get('X-CSRF-Token')).toBe('csrf-token')

  request.resolve(new Response(null, { status: 204 }))
  await waitFor(() => {
    expect(dialog.isConnected).toBe(false)
    expect(
      queryClient.getQueryData(accountQueryKeys.avatarVersion('user-1')),
    ).toEqual(expect.any(Number))
  })
})

test('keeps upload and confirmed removal disabled without a CSRF token', async () => {
  const fetchMock = mock()
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const user = userEvent.setup()
  await openAvatar(user, false)

  await user.upload(
    screen.getByLabelText('Choose image'),
    new File(['image'], 'avatar.png', { type: 'image/png' }),
  )
  expect(uploadButton().disabled).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Remove avatar' }))
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: /^Remove$/,
    }).disabled,
  ).toBe(true)
  expect(fetchMock).not.toHaveBeenCalled()
})

function uploadButton() {
  return screen.getByRole<HTMLButtonElement>('button', {
    name: 'Upload avatar',
  })
}

async function openAvatar(
  user: ReturnType<typeof userEvent.setup>,
  hasCsrfToken = true,
) {
  const result = renderAvatar(hasCsrfToken)
  await user.click(screen.getByRole('button', { name: 'Change avatar' }))
  return result
}

function renderAvatar(hasCsrfToken: boolean) {
  const queryClient = new QueryClient()
  const session: SessionResponse = {
    authenticated: true,
    requires_onboarding: false,
    refresh_required: false,
    csrf_token: 'csrf-token',
    user: {
      id: 'user-1',
      email: 'person@example.com',
      created_at: '2026-07-01T12:00:00Z',
      has_password: false,
    },
    entitlements: {
      goal_limit: 10,
      can_export: false,
      priority_support: false,
    },
    public_config: {
      app_name: 'Boilerplate',
      app_env: 'test',
      app_url: 'https://example.com',
      support_email: 'support@example.com',
      billing_enabled: false,
      google_oauth_enabled: false,
      github_oauth_enabled: false,
    },
  }

  const result = render(
    <QueryClientProvider client={queryClient}>
      <AvatarCard
        session={session}
        csrfToken={() => (hasCsrfToken ? 'csrf-token' : undefined)}
        hasCsrfToken={hasCsrfToken}
      />
    </QueryClientProvider>,
  )
  return { ...result, queryClient }
}
