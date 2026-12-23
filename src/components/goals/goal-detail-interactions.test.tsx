import { afterEach, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'

import { goalsQueryKeys } from '@/lib/api/goals'
import { sessionQueryKey } from '@/lib/api/session'
import type { GoalDetailResponse, SessionResponse } from '@/lib/api/types'

import { GoalDetailView } from './goal-detail-view'

const originalFetch = globalThis.fetch
const clients: QueryClient[] = []

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const client of clients.splice(0)) client.clear()
})

test('the next step completes with pending protection and updates progress and collection caches', async () => {
  const detail = detailFixture()
  const nextDetail: GoalDetailResponse = {
    goal: { ...detail.goal, current_step: 3 },
    entries: [
      ...detail.entries,
      { ...detail.entries[0], id: 'entry-3', step: 3, note: '' },
    ],
  }
  let completeRequest: RequestInit | undefined
  let resolveComplete!: (response: Response) => void
  globalThis.fetch = mock(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      completeRequest = init
      return new Promise<Response>((resolve) => {
        resolveComplete = resolve
      })
    },
  ) as unknown as typeof fetch
  const client = renderDetail(detail)
  const user = userEvent.setup({ delay: null })
  expect(
    screen
      .getByRole('button', { name: 'Step 4 locked.' })
      .hasAttribute('disabled'),
  ).toBe(true)

  await user.click(screen.getByRole('button', { name: 'Complete step 3.' }))
  await waitFor(() => expect(completeRequest?.method).toBe('POST'))
  expect(new Headers(completeRequest?.headers).get('X-CSRF-Token')).toBe(
    'test-csrf',
  )
  expect(
    screen
      .getByRole('button', { name: 'Complete step 3.' })
      .hasAttribute('disabled'),
  ).toBe(true)
  expect(
    screen
      .getByRole('button', { name: 'Step 2 completed. Open entry details.' })
      .hasAttribute('disabled'),
  ).toBe(true)

  resolveComplete(Response.json(nextDetail))
  await waitFor(() =>
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '3',
    ),
  )
  expect(
    client.getQueryData<GoalDetailResponse>(
      goalsQueryKeys.detail('user-test', 'goal-test'),
    ),
  ).toEqual(nextDetail)
  expect(
    client.getQueryState(goalsQueryKeys.lists('user-test'))?.isInvalidated,
  ).toBe(true)
  expect(
    client.getQueryState(goalsQueryKeys.dashboard('user-test'))?.isInvalidated,
  ).toBe(true)
  expect(
    screen
      .getByRole('button', { name: 'Complete step 4.' })
      .hasAttribute('disabled'),
  ).toBe(false)
})

test('entry date selection uses the System picker and saves its local date with the note', async () => {
  const detail = detailFixture()
  let saved: Record<string, unknown> | undefined
  globalThis.fetch = mock(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      saved = JSON.parse(String(init?.body)) as Record<string, unknown>
      return Response.json({
        ...detail,
        entries: detail.entries.map((entry) =>
          entry.step === 2 ? { ...entry, ...saved } : entry,
        ),
      })
    },
  ) as unknown as typeof fetch
  const client = renderDetail(detail)
  const user = userEvent.setup({ delay: null })

  await user.click(
    screen.getByRole('button', {
      name: 'Step 2 completed. Open entry details.',
    }),
  )
  const dialog = screen.getByRole('dialog', { name: 'Step 2' })
  const dateField = within(dialog).getByRole('combobox', {
    name: 'Completed At',
  })
  fireEvent.click(dateField)
  fireEvent.click(screen.getByRole('gridcell', { name: 'December 13, 2027' }))
  expect((dateField as HTMLInputElement).value).toBe('Dec 13, 2027')
  await user.click(within(dialog).getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(saved).toEqual({
      note: 'Practiced the next piece.',
      completed_at: new Date(2027, 11, 13).toISOString(),
    }),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(
    client.getQueryData<GoalDetailResponse>(
      goalsQueryKeys.detail('user-test', 'goal-test'),
    )?.entries[1].completed_at,
  ).toBe(new Date(2027, 11, 13).toISOString())
  expect(
    client.getQueryState(goalsQueryKeys.lists('user-test'))?.isInvalidated,
  ).toBe(false)
  expect(
    client.getQueryState(goalsQueryKeys.dashboard('user-test'))?.isInvalidated,
  ).toBe(false)
})

test('only the latest completed step offers Uncomplete', async () => {
  renderDetail(detailFixture())
  const user = userEvent.setup({ delay: null })
  await user.click(
    screen.getByRole('button', {
      name: 'Step 1 completed. Open entry details.',
    }),
  )
  expect(screen.queryByRole('button', { name: 'Uncomplete' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await user.click(
    screen.getByRole('button', {
      name: 'Step 2 completed. Open entry details.',
    }),
  )
  expect(screen.getByRole('button', { name: 'Uncomplete' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Uncomplete' }))
  expect(
    screen.getByRole('alertdialog', { name: 'Uncomplete Step' }),
  ).toBeTruthy()
})

test('the Details actions open the existing edit and delete dialogs', async () => {
  const request = mock(async () => Response.json(detailFixture()))
  globalThis.fetch = request as unknown as typeof fetch
  renderDetail(detailFixture())
  const user = userEvent.setup({ delay: null })

  await user.click(screen.getByRole('button', { name: 'Open goal actions' }))
  await user.click(screen.getByRole('menuitem', { name: 'Edit Goal' }))
  expect(screen.getByRole('dialog', { name: 'Edit Goal' })).toBeTruthy()
  expect((screen.getByLabelText('Goal Title') as HTMLInputElement).value).toBe(
    'Practice piano',
  )
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  // Selecting a menu item intentionally leaves the menu open behind the dialog,
  // matching the original onSelect preventDefault behavior.
  const deleteItem = screen.queryByRole('menuitem', { name: 'Delete Goal' })
  if (!deleteItem)
    await user.click(screen.getByRole('button', { name: 'Open goal actions' }))
  await user.click(screen.getByRole('menuitem', { name: 'Delete Goal' }))
  const confirmation = screen.getByRole('alertdialog', { name: 'Delete Goal' })
  expect(confirmation.textContent).toContain('This action cannot be undone.')
  await user.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(request).not.toHaveBeenCalled()
})

function renderDetail(detail: GoalDetailResponse) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  clients.push(client)
  client.setQueryData(sessionQueryKey, {
    authenticated: true,
    requires_onboarding: false,
    refresh_required: false,
    csrf_token: 'test-csrf',
    user: {
      id: 'user-test',
      email: 'robin@example.com',
      created_at: '2027-12-12T12:00:00Z',
      has_password: true,
    },
    entitlements: { goal_limit: 3, can_export: false, priority_support: false },
    public_config: {
      app_name: 'Law of 100',
      app_env: 'test',
      app_url: 'https://example.com',
      support_email: 'support@example.com',
      billing_enabled: false,
      google_oauth_enabled: false,
      github_oauth_enabled: false,
    },
  } satisfies SessionResponse)
  client.setQueryData(
    goalsQueryKeys.detail('user-test', detail.goal.id),
    detail,
  )
  client.setQueryData(goalsQueryKeys.lists('user-test'), {
    items: [detail.goal],
  })
  client.setQueryData(goalsQueryKeys.dashboard('user-test'), [detail.goal])
  render(
    <AppRouterContext.Provider
      value={{
        back: mock(),
        forward: mock(),
        push: mock(),
        replace: mock(),
        prefetch: mock(),
        refresh: mock(),
        bfcacheId: 'test',
      }}
    >
      <QueryClientProvider client={client}>
        <GoalDetailView goalId={detail.goal.id} />
      </QueryClientProvider>
    </AppRouterContext.Provider>,
  )
  return client
}

function detailFixture(): GoalDetailResponse {
  return {
    goal: {
      id: 'goal-test',
      user_id: 'user-test',
      title: 'Practice piano',
      description: 'One piece at a time.',
      status: 'active',
      current_step: 2,
      created_at: '2027-12-12T12:00:00Z',
      updated_at: '2027-12-12T12:00:00Z',
    },
    entries: [1, 2].map((step) => ({
      id: `entry-${step}`,
      goal_id: 'goal-test',
      step,
      completed: true,
      note: 'Practiced the next piece.',
      completed_at: '2027-12-12T12:00:00Z',
      created_at: '2027-12-12T12:00:00Z',
    })),
  }
}
