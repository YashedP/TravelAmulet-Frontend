import type { Page } from '@playwright/test'

import { apiTrips } from '../src/fixtures/travel/api-example'

import {
  appOrigin,
  authenticatedSession,
  expect,
  guestSession,
  test,
} from './authenticated-app.fixture'
import { apiOrigin, corsHeaders, expectNoDocumentOverflow } from './helpers'
import { mockTrips } from './trips-api'

const lakes = '/answer?id=ans_lakes'
const headers = corsHeaders(appOrigin)
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const saves = (calls: string[]) =>
  calls.filter((call) => call === 'POST /v1/trips').length

/** An API that signs somebody in by code or password, and asks for a name first when `named` is false. */
async function mockSignIn(page: Page, named = true) {
  const state = { signedIn: false, named }
  const session = () => ({
    ...(state.signedIn ? authenticatedSession : guestSession),
    requires_onboarding: state.signedIn && !state.named,
  })
  const answer = (path: string, reply: () => object | null) =>
    page.route(`${apiOrigin}${path}`, (route) => {
      const json = reply()
      return json
        ? route.fulfill({ headers, json })
        : route.fulfill({ headers, status: 204 })
    })
  await answer('/v1/session', session)
  await answer('/v1/auth/email-challenges', () => ({
    status: 'sent',
    challenge_id: 'save',
    expires_at: new Date(Date.now() + 600_000).toISOString(),
  }))
  for (const path of [
    '/v1/auth/email-challenges/save/verify',
    '/v1/auth/password',
    '/v1/auth/reset-password',
  ])
    await answer(path, () => {
      state.signedIn = true
      return session()
    })
  await answer('/v1/auth/password-reset/email-challenges', () => ({
    status: 'sent',
    challenge_id: 'reset',
    expires_at: new Date(Date.now() + 600_000).toISOString(),
  }))
  await answer(
    '/v1/auth/password-reset/email-challenges/reset/verify',
    () => null,
  )
  await answer('/v1/auth/onboarding', () => {
    state.named = true
    return null
  })
  return state
}

async function askForCode(page: Page) {
  await page.getByLabel('Email', { exact: true }).fill('robin@example.com')
  await page.getByRole('button', { name: 'Continue with Email' }).click()
  await expect(page.getByLabel('Email code', { exact: true })).toBeVisible()
}

const enterCode = (page: Page) =>
  page.getByLabel('Email code', { exact: true }).fill('ABCDEFGH')

test('signing in to save returns to the answer, saved once @phone', async ({
  page,
}) => {
  await mockSignIn(page)
  const calls = await mockTrips(page)
  await page.goto(lakes)
  await page.getByRole('link', { name: 'Sign in to save' }).click()
  await expect(page).toHaveURL(/\/auth\?save=ans_lakes$/)
  await expect(h1(page)).toHaveText('Sign in to save this trip')
  await askForCode(page)
  // a reload forgets the code that was sent, and not what it was for
  await page.reload()
  await expect(h1(page)).toHaveText('Sign in to save this trip')
  await askForCode(page)
  await enterCode(page)

  await expect(page).toHaveURL(new RegExp(`${lakes.replace('?', '\\?')}$`))
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'See saved trips' }),
  ).toBeVisible()
  expect(saves(calls)).toBe(1)
  await expectNoDocumentOverflow(page)

  // the same address again leads to the answer and writes nothing
  await page.goto('/auth?save=ans_lakes')
  await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
  expect(saves(calls)).toBe(1)
})

test('the answer to save survives the password pages and the first name', async ({
  page,
}) => {
  await mockSignIn(page, false)
  const calls = await mockTrips(page)
  await page.goto('/auth?save=ans_lakes')
  await page.getByRole('link', { name: 'Sign in with password' }).click()
  await expect(page).toHaveURL(/\/auth\/password\?save=ans_lakes$/)
  await expect(h1(page)).toHaveText('Sign in to save this trip')
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(page).toHaveURL(/\/auth\/forgot-password\?save=ans_lakes$/)
  await page.getByRole('link', { name: 'Back to password sign in' }).click()
  await expect(page).toHaveURL(/\/auth\/password\?save=ans_lakes$/)
  await page.getByLabel('Email', { exact: true }).fill('robin@example.com')
  await page.getByLabel('Password', { exact: true }).fill('a-valid-password-1')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/auth\/onboarding\?save=ans_lakes$/)
  await page.reload()
  await page.getByLabel('Name', { exact: true }).fill('Robin')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
  expect(saves(calls)).toBe(1)
})

test('a press before the script is here cannot lose the answer to save', async ({
  page,
}) => {
  await mockSignIn(page)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/_next/static/**/*.js', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/auth?save=ans_lakes', { waitUntil: 'commit' })
  await expect(page.getByText('Sign in with password instead')).toBeVisible()
  // no link of the page's first picture leads to a sign-in page without the id
  await expect(page.locator('main a[href^="/auth"]')).toHaveCount(0)
  release()
  await page.getByRole('link', { name: 'Sign in with password' }).click()
  await expect(page).toHaveURL(/\/auth\/password\?save=ans_lakes$/)
})

test('the answer to save survives a new password', async ({ page }) => {
  await mockSignIn(page)
  const calls = await mockTrips(page)
  await page.goto('/auth/forgot-password?save=ans_lakes')
  await page.getByLabel('Email', { exact: true }).fill('robin@example.com')
  await page.getByRole('button', { name: 'Send reset code' }).click()
  await enterCode(page)
  await expect(page).toHaveURL(/\/auth\/reset-password\?save=ans_lakes$/)
  await page.getByLabel('New password').fill('a-valid-password-1')
  await page.getByLabel('Confirm password').fill('a-valid-password-1')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
  expect(saves(calls)).toBe(1)
})

test('a list read before the trip was saved does not take Saved away', async ({
  page,
}) => {
  await mockTrips(page)
  let release = () => {}
  let first = true
  await page.route(`${apiOrigin}/v1/trips?*`, async (route) => {
    if (!first) return route.fallback()
    first = false
    await new Promise<void>((resolve) => (release = resolve))
    await route
      .fulfill({ headers, json: { items: apiTrips(), next_cursor: null } })
      .catch(() => {})
  })
  const dropped = page.waitForEvent(
    'requestfailed',
    (request) =>
      request.method() === 'GET' && request.url().includes('/trips?'),
  )
  await page.goto(lakes)
  await page.getByRole('button', { name: 'Save trip' }).click()
  const saved = page.getByRole('button', { name: 'Saved' })
  await expect(saved).toBeVisible()
  await dropped
  release()
  await expect(saved).toBeVisible()
})

test('signing in in another tab saves what this one waits for', async ({
  page,
}) => {
  await page.clock.install()
  const state = await mockSignIn(page)
  const calls = await mockTrips(page)
  await page.goto('/auth?save=ans_lakes')
  await expect(h1(page)).toHaveText('Sign in to save this trip')
  await expect(
    page.getByRole('button', { name: 'Continue with Email' }),
  ).toBeEnabled()
  state.signedIn = true
  await page.clock.fastForward(31_000)
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
  expect(saves(calls)).toBe(1)
})

for (const address of ['https://example.com/x', '//example.com', '../app'])
  test(`only an answer's id is taken from the address: ${address}`, async ({
    page,
  }) => {
    await mockSignIn(page)
    const calls = await mockTrips(page)
    await page.goto(`/auth?save=${encodeURIComponent(address)}`)
    await expect(h1(page)).toBeVisible()
    await expect(h1(page)).not.toHaveText('Sign in to save this trip')
    await askForCode(page)
    await enterCode(page)
    await expect(page).toHaveURL(`${appOrigin}/app/trips`)
    expect(saves(calls)).toBe(0)
  })

test('an address alone never writes to an account', async ({ page }) => {
  const calls = await mockTrips(page)
  await page.goto('/auth?save=ans_lakes')
  await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
  // it waits for a press, which keeps the focus
  const save = page.getByRole('button', { name: 'Save trip' })
  await save.focus()
  expect(saves(calls)).toBe(0)
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByText(/^It works until/)).toBeVisible()
  await save.focus()
  const before = await save.boundingBox()
  await page.keyboard.press('Enter')
  const saved = page.getByRole('button', { name: 'Saved' })
  await expect(saved).toBeFocused()
  expect(await saved.boundingBox()).toEqual(before)
  await expect(
    page.getByRole('link', { name: 'See saved trips' }),
  ).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(saved).toBeVisible()
  expect(saves(calls)).toBe(1)
})

test.describe('through Google, which leaves the site', () => {
  /** The API's half: it signs in and gives the answer's id back. */
  async function mockGoogle(page: Page, named = true) {
    const state = await mockSignIn(page, named)
    const config = {
      ...guestSession.public_config,
      google_oauth_enabled: true,
    }
    await page.route(`${apiOrigin}/v1/session`, (route) =>
      route.fulfill({
        headers,
        json: {
          ...(state.signedIn ? authenticatedSession : guestSession),
          requires_onboarding: state.signedIn && !state.named,
          public_config: config,
        },
      }),
    )
    const started: string[] = []
    await page.route(`${apiOrigin}/auth/google**`, (route) => {
      const { search, searchParams } = new URL(route.request().url())
      started.push(search)
      state.signedIn = true
      const back = `${appOrigin}${complete(searchParams.get('save'))}`
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(back)})</script>`,
      })
    })
    return { state, started }
  }
  const complete = (save: string | null) =>
    `/auth/complete?auth=oauth${save ? `&save=${save}` : ''}`
  const google = (page: Page) =>
    page.getByRole('link', { name: 'Continue with Google' })
  const notSaved = async (page: Page, calls: string[]) => {
    await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
    await expect(page.getByRole('button', { name: 'Save trip' })).toBeVisible()
    expect(saves(calls)).toBe(0)
  }

  test('the answer is saved once', async ({ page }) => {
    const { started } = await mockGoogle(page)
    const calls = await mockTrips(page)
    await page.goto('/auth?save=ans_lakes')
    await google(page).click()
    await expect(page).toHaveURL(/\/answer\?id=ans_lakes$/)
    await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
    expect(started).toEqual(['?save=ans_lakes'])
    expect(saves(calls)).toBe(1)
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  })

  test('a new account saves it when the name is given', async ({ page }) => {
    await mockGoogle(page, false)
    const calls = await mockTrips(page)
    await page.goto('/auth?save=ans_lakes')
    await google(page).click()
    await expect(page).toHaveURL(/\/auth\/onboarding\?save=ans_lakes$/)
    await page.getByLabel('Name', { exact: true }).fill('Robin')
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
    expect(saves(calls)).toBe(1)
  })

  test('a crafted address does not write to an account that is signed in', async ({
    page,
  }) => {
    const { state } = await mockGoogle(page)
    state.signedIn = true
    const calls = await mockTrips(page)
    await page.goto(complete('ans_lakes'))
    await notSaved(page, calls)
  })

  test('a crafted start of the sign-in does not either', async ({ page }) => {
    // the provider may ask nothing, so one press on somebody's link ends here
    const { started } = await mockGoogle(page)
    const calls = await mockTrips(page)
    await page.goto(`${apiOrigin}/auth/google?save=ans_lakes`)
    await notSaved(page, calls)
    expect(started).toHaveLength(1)
  })

  test('nor with a new account, whose first name would save it', async ({
    page,
  }) => {
    await mockGoogle(page, false)
    const calls = await mockTrips(page)
    await page.goto(`${apiOrigin}/auth/google?save=ans_lakes`)
    await expect(page).toHaveURL(/\/auth\/onboarding\?save=ans_lakes$/)
    await page.getByLabel('Name', { exact: true }).fill('Robin')
    await page.getByRole('button', { name: 'Continue' }).click()
    await notSaved(page, calls)
  })

  test('nor the address of the page that asks for a name', async ({ page }) => {
    const { state } = await mockGoogle(page, false)
    state.signedIn = true
    const calls = await mockTrips(page)
    // the sign-in page passes it on, but saw nobody signed out
    await page.goto('/auth?save=ans_lakes')
    await expect(page).toHaveURL(/\/auth\/onboarding\?save=ans_lakes$/)
    await page.getByLabel('Name', { exact: true }).fill('Robin')
    await page.getByRole('button', { name: 'Continue' }).click()
    await notSaved(page, calls)
  })

  test('a failed sign-in uses the marker up and keeps the answer', async ({
    page,
  }) => {
    const { state } = await mockGoogle(page)
    const calls = await mockTrips(page)
    const failed = `${appOrigin}/auth/complete?auth_error=oauth_failed&save=ans_lakes`
    await page.route(`${apiOrigin}/auth/google**`, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(failed)})</script>`,
      }),
    )
    await page.goto('/auth?save=ans_lakes')
    await google(page).click()
    await expect(
      page.getByRole('link', { name: 'Back to sign in' }),
    ).toHaveAttribute('href', '/auth?save=ans_lakes')
    await expect.poll(() => page.evaluate(() => sessionStorage.length)).toBe(0)
    state.signedIn = true
    await page.goto(complete('ans_lakes'))
    await notSaved(page, calls)
  })

  test('nor after a sign-in for another answer was left', async ({ page }) => {
    const { state } = await mockGoogle(page)
    const calls = await mockTrips(page)
    await page.goto('/auth?save=ans_climbing')
    await page.route(`${apiOrigin}/auth/google**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: 'Choose an account' }),
    )
    await google(page).click()
    await expect(page.getByText('Choose an account')).toBeVisible()
    state.signedIn = true
    await page.goto(complete('ans_lakes'))
    await notSaved(page, calls)
    // and what was left over is used up
    await page.goto(complete('ans_climbing'))
    await expect(page.getByRole('button', { name: 'Save trip' })).toBeVisible()
    expect(saves(calls)).toBe(0)
  })
})

test.describe('what could not be saved after signing in says why', () => {
  const signInFor = async (page: Page, id: string) => {
    await page.goto(`/auth?save=${id}`)
    await askForCode(page)
    await enterCode(page)
    await expect(page).toHaveURL(new RegExp(`/answer\\?id=${id}$`))
  }

  test('the account is full', async ({ page, allowResponseStatuses }) => {
    allowResponseStatuses(409)
    await mockSignIn(page)
    const [trip] = apiTrips()
    await mockTrips(
      page,
      Array.from({ length: 100 }, (_, at) => ({
        ...trip!,
        id: `trip-${at}`,
        answer_id: `ans_${at}`,
      })),
    )
    await signInFor(page, 'ans_lakes')
    const why = page.getByRole('alert').filter({ hasText: '100 saved trips' })
    await expect(why).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save trip' })).toBeVisible()
    await why.getByRole('link', { name: 'See saved trips' }).click()
    await expect(page).toHaveURL(/\/app\/trips$/)
  })

  test('the answer is no longer kept', async ({
    page,
    allowResponseStatuses,
  }) => {
    allowResponseStatuses(404)
    await mockSignIn(page)
    await signInFor(page, 'ans_old')
    await expect(h1(page)).toHaveText('This answer is no longer kept')
    await expect(page.getByText('It could not be saved.')).toBeVisible()
  })

  test('the answer is only a search', async ({
    page,
    allowResponseStatuses,
  }) => {
    allowResponseStatuses(409)
    await mockSignIn(page)
    await mockTrips(page)
    await signInFor(page, 'ans_searched')
    await expect(
      page.getByText('Only a written answer can be saved.'),
    ).toBeVisible()
  })
})
