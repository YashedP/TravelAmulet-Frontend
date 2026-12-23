import {
  authenticatedSession,
  guestSession,
  appOrigin,
  expect,
  test,
} from './authenticated-app.fixture'
import { apiOrigin, corsHeaders, isPhone, openPage } from './helpers'

const headers = corsHeaders(appOrigin)

for (const billing_enabled of [true, false]) {
  test(`gates authenticated billing when billing is ${billing_enabled} @phone`, async ({
    page,
  }, testInfo) => {
    await page.route(`${apiOrigin}/v1/session`, (route) =>
      route.fulfill({
        headers,
        json: {
          ...authenticatedSession,
          public_config: {
            ...authenticatedSession.public_config,
            billing_enabled,
          },
        },
      }),
    )
    await openPage(page, '/app/dashboard')
    if (isPhone(testInfo))
      await page.getByRole('button', { name: 'Open navigation' }).click()
    const sidebar = isPhone(testInfo)
      ? page.getByRole('dialog', { name: 'Sidebar' })
      : page.getByRole('complementary', { name: 'Sidebar' })
    await expect(
      sidebar.getByRole('link', { name: 'Billing', exact: true }),
    ).toHaveCount(billing_enabled ? 1 : 0)
    if (isPhone(testInfo)) await page.keyboard.press('Escape')
    await page.goto('/app/billing')
    if (billing_enabled)
      await expect(
        page.getByRole('heading', { level: 1, name: 'Billing' }),
      ).toBeVisible()
    else await expect(page).toHaveURL(/\/app\/dashboard$/)
  })
}

test('carries a guest annual purchase through password sign in to billing', async ({
  page,
}) => {
  let signedIn = false
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({
      headers,
      json: signedIn ? authenticatedSession : guestSession,
    }),
  )
  await page.route(`${apiOrigin}/v1/auth/password`, (route) => {
    signedIn = true
    return route.fulfill({ headers, json: authenticatedSession })
  })
  await page.goto('/auth?plan=pro&interval=yearly')
  await expect(page).toHaveURL(/\/auth\?plan=pro&interval=yearly$/)
  await page.getByRole('link', { name: /password/i }).click()
  await expect(page).toHaveURL(/\/auth\/password$/)
  await expect(
    page.getByText('Sign in with your password', { exact: true }),
  ).toBeVisible()
  await expect(page.locator('main button[type="submit"]')).toBeEnabled()
  await page.getByLabel('Email', { exact: true }).fill('buyer@example.com')
  await page
    .getByLabel('Password', { exact: true })
    .fill('example-password-123')
  const intentCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'law100_purchase_intent',
  )
  expect(intentCookie).toBeDefined()
  expect(JSON.parse(decodeURIComponent(intentCookie!.value))).toMatchObject({
    plan: 'pro',
    interval: 'yearly',
  })
  await page.locator('main button[type="submit"]').click()
  await expect(page).toHaveURL(/\/app\/billing\?plan=pro&interval=yearly$/)
  await expect(page.getByRole('button', { name: /Yearly/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('Selected plan', { exact: true })).toBeVisible()
  expect(
    (await page.context().cookies()).find(
      (cookie) => cookie.name === 'law100_purchase_intent',
    ),
  ).toBeUndefined()
})

test('opens billing with a chosen plan and sends one checkout with the chosen interval', async ({
  page,
}) => {
  let calls = 0
  let release: () => void = () => {}
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`${apiOrigin}/v1/billing/checkout`, async (route) => {
    calls++
    expect(route.request().postDataJSON()).toEqual({
      plan_id: 'pro',
      interval: 'yearly',
    })
    expect(route.request().headers()['x-csrf-token']).toBe('playwright-csrf')
    await pending
    await route.fulfill({
      headers,
      json: { url: `${appOrigin}/app/billing?session_id=example-checkout` },
    })
  })
  await page.goto('/app/billing?plan=pro&interval=yearly')
  await expect(page.getByText('Selected plan', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Upgrade to Pro' }).click()
  await expect.poll(() => calls).toBe(1)
  await expect(page.getByRole('button', { name: 'Opening...' })).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Upgrade to Enterprise' }),
  ).toBeDisabled()
  release()
  await expect(page).toHaveURL(/session_id=example-checkout/)
  await expect(page.getByText('Billing updated', { exact: true })).toBeVisible()
  expect(calls).toBe(1)
})
