import {
  test,
  expect,
  authenticatedSession,
  guestSession,
  appOrigin,
} from './authenticated-app.fixture'
import { apiOrigin, corsHeaders } from './helpers'

const headers = corsHeaders(appOrigin)
const guest = guestSession
const fixtureNow = new Date().toISOString()

test.describe('rejected email codes', () => {
  test.use({
    expected_http_errors: [
      `${apiOrigin}/v1/auth/email-challenges/feedback/verify`,
    ],
  })
  test('shows code expiry, resend, refusal and success before navigating', async ({
    page,
  }) => {
    await page.route(`${apiOrigin}/v1/session`, (route) =>
      route.fulfill({ headers, json: guest }),
    )
    await page.route(`${apiOrigin}/v1/auth/email-challenges`, (route) =>
      route.fulfill({
        headers,
        json: {
          status: 'sent',
          challenge_id: 'feedback',
          expires_at: new Date(Date.parse(fixtureNow) + 600_000).toISOString(),
        },
      }),
    )
    let attempts = 0
    let release: (() => void) | undefined
    await page.route(
      `${apiOrigin}/v1/auth/email-challenges/feedback/verify`,
      async (route) => {
        attempts++
        if (attempts === 2)
          await new Promise<void>((resolve) => (release = resolve))
        if (attempts === 1)
          await route.fulfill({
            headers: {
              ...headers,
              'content-type': 'application/problem+json',
            },
            status: 400,
            body: JSON.stringify({
              type: 'about:blank',
              title: 'Bad Request',
              status: 400,
              code: 'invalid_email_code',
              detail: 'Invalid code.',
            }),
          })
        else await route.fulfill({ headers, json: authenticatedSession })
      },
    )
    await page.goto('/auth')
    await page.getByLabel('Email', { exact: true }).fill('feedback@example.com')
    await page.getByRole('button', { name: 'Continue with Email' }).click()
    await expect(page.getByText(/^Expires in/)).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Send again in/ }),
    ).toBeDisabled()

    // The code is one real input drawn as eight separate wells.
    const code = page.getByLabel('Email code', { exact: true })
    const wells = page.locator('[data-slot="input-otp-slot"]')
    await expect(code).toHaveCount(1)
    await expect(wells).toHaveCount(8)
    await expect(page.locator('[data-slot="input-otp-separator"]')).toHaveCount(
      0,
    )
    const submit = page.locator('main button[type="submit"]')
    await code.fill('ABCDEFGH')
    await expect(submit).toHaveAttribute('data-status', 'error')
    // an invalid code puts the rose edge on every well
    await expect(page.locator('[data-slot="input-otp"]')).toHaveClass(/\bbad\b/)
    await expect(wells.and(page.locator('[aria-invalid="true"]'))).toHaveCount(
      8,
    )
    await expect(page).toHaveURL(/\/auth$/)

    await code.fill('HGFEDCBA')
    await expect.poll(() => attempts).toBe(2)
    await expect(submit).toHaveAttribute('data-status', 'pending')
    release?.()
    await expect(page).toHaveURL(/\/app\/trips$/)
    expect(attempts).toBe(2)
  })
})

test('shows password refusal and successful confirmation', async ({ page }) => {
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers, json: guest }),
  )
  let logins = 0
  await page.route(`${apiOrigin}/v1/auth/password`, (route) => {
    logins++
    expect(route.request().postDataJSON()).toEqual({
      email: 'feedback@example.com',
      password: 'a-valid-password-123',
    })
    return route.fulfill({ headers, json: authenticatedSession })
  })
  await page.goto('/auth/password')
  const submit = page.locator('main button[type="submit"]')
  await submit.click()
  // refused where the person acts: nothing is sent
  await expect(page.locator('main [aria-invalid="true"]').first()).toBeVisible()
  expect(logins).toBe(0)
  await page.getByLabel('Email', { exact: true }).fill('feedback@example.com')
  await page
    .getByLabel('Password', { exact: true })
    .fill('a-valid-password-123')
  await submit.click()
  await expect(page).toHaveURL(/\/app\/trips$/)
  expect(logins).toBe(1)
})

test('keeps onboarding fields steady and confirms success before navigation', async ({
  page,
}) => {
  let complete = false
  let onboarding: unknown
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({
      headers,
      json: { ...authenticatedSession, requires_onboarding: !complete },
    }),
  )
  await page.route(`${apiOrigin}/v1/auth/onboarding`, (route) => {
    onboarding = route.request().postDataJSON()
    complete = true
    return route.fulfill({ headers, status: 204 })
  })
  await page.goto('/auth/onboarding')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const name = page.getByLabel('Name', { exact: true })
  const before = await name.boundingBox()
  const submit = page.locator('main button[type="submit"]')
  await submit.click()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  // an error never moves what is above it
  expect((await name.boundingBox())!.x).toBe(before!.x)
  expect(onboarding).toBeUndefined()
  await name.fill('Robin')
  await submit.click()
  await expect(page).toHaveURL(/\/app\/trips$/)
  expect(onboarding).toEqual({ name: 'Robin' })
})

test('the countdown is not read out, and sending another code is', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(500)
  await page.clock.install()
  let refuse = false
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers, json: guest }),
  )
  await page.route(`${apiOrigin}/v1/auth/email-challenges`, (route) =>
    refuse
      ? route.fulfill({ headers, status: 500, json: {} })
      : route.fulfill({
          headers,
          json: {
            status: 'sent',
            challenge_id: 'quiet',
            expires_at: new Date(Date.now() + 600_000).toISOString(),
          },
        }),
  )
  await page.goto('/auth')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
  await page.getByLabel('Email', { exact: true }).fill('quiet@example.com')
  await page.getByRole('button', { name: 'Continue with Email' }).click()
  await expect(page.getByText(/^Expires in/)).toBeVisible()
  await page.evaluate(() => {
    const said: string[] = []
    Object.assign(window, { said })
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        const live = (
          target instanceof Element ? target : target.parentElement
        )?.closest('[aria-live], [role="status"], [role="alert"]')
        const text = live?.textContent?.trim()
        if (text && said.at(-1) !== text) said.push(text)
      }
    }).observe(document.querySelector('main')!, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  const said = () =>
    page.evaluate(() => (window as unknown as { said: string[] }).said)
  await page.clock.runFor(61_000)
  await expect(page.getByText(/^Expires in 8:5/)).toBeVisible()
  expect(await said()).toEqual([])
  await page.getByRole('button', { name: 'Send another code' }).click()
  await expect.poll(said).toContain('Another code was sent.')
  expect((await said()).length).toBeLessThanOrEqual(2)

  // one that could not be sent is not called sent
  refuse = true
  await page.clock.runFor(61_000)
  await page.getByRole('button', { name: 'Send another code' }).click()
  await expect(page.getByRole('main').getByRole('alert')).not.toHaveText('')
  await expect(page.getByText('Another code was sent.')).toHaveCount(0)
})

for (const [address, sentence] of [
  ['/auth/error', 'Try again, or use another method.'],
  ['/auth/error?code=oauth_state_invalid', /start again here/],
  [
    '/auth/complete?auth_error=oauth_failed',
    'Try again, or use another method.',
  ],
  ['/auth/complete', 'Try again, or use another method.'],
] as const)
  test(`a failed sign-in says one thing and leads on: ${address}`, async ({
    page,
  }) => {
    await page.route(`${apiOrigin}/v1/session`, (route) =>
      route.fulfill({ headers, json: guest }),
    )
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Sign-in did not work',
    )
    const main = page.getByRole('main')
    await expect(main.getByText(sentence)).toBeVisible()
    await main.getByRole('link').click()
    await expect(page).toHaveURL(/\/auth$/)
  })
