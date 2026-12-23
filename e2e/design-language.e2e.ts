import {
  guestSession,
  appOrigin,
  expect,
  test,
} from './authenticated-app.fixture'
import {
  apiOrigin,
  corsHeaders,
  expectNoDocumentOverflow,
  isPhone,
  openPage,
} from './helpers'

const guest = guestSession
const surfaces = [
  '/app/dashboard',
  '/app/goals',
  '/app/goals/goal-one',
  '/app/settings',
  '/app/billing',
]

test('opens every main route without sideways scrolling @phone', async ({
  page,
}) => {
  for (const path of surfaces) {
    await openPage(page, path)
    await page.waitForLoadState('networkidle')
    await expectNoDocumentOverflow(page, path)
  }
})

test('opens the navigation drawer and follows a link @phone', async ({
  page,
}, testInfo) => {
  if (!isPhone(testInfo))
    await page.setViewportSize({ width: 390, height: 844 })
  await openPage(page, '/app/dashboard')
  const trigger = page.getByRole('button', { name: 'Open navigation' })
  await trigger.click()
  const drawer = page.getByRole('dialog', { name: 'Sidebar' })
  await expect(drawer).toBeVisible()
  await expect(
    drawer.getByRole('link', { name: 'Dashboard', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await trigger.click()
  await drawer.getByRole('link', { name: 'Goals', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/goals$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Law of 100' }),
  ).toBeVisible()
  await expect(drawer).toBeHidden()
  await expectNoDocumentOverflow(page)
})

test('keeps the final navigation choice during rapid route changes', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Uses the desktop sidebar')
  await openPage(page, '/app/dashboard')
  const side = page.getByRole('complementary', { name: 'Sidebar' })
  await side
    .getByRole('link', { name: 'Goals', exact: true })
    .click({ noWaitAfter: true })
  await side
    .getByRole('link', { name: 'Settings', exact: true })
    .click({ noWaitAfter: true })
  await side.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/dashboard$/)
  await expect(
    side.getByRole('link', { name: 'Dashboard', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible()
})

test('keeps every entry panel contained on narrow screens', async ({
  page,
}) => {
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers: corsHeaders(appOrigin), json: guest }),
  )
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/auth', '/auth/password', '/auth/forgot-password']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${path} at ${width}px`,
      ).toBeLessThanOrEqual(width)
      for (const input of await page.locator('main input:visible').all()) {
        const box = await input.boundingBox()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      }
    }
  }
})

test('returns focus to the phone navigation trigger after Escape @phone', async ({
  page,
}, testInfo) => {
  if (!isPhone(testInfo))
    await page.setViewportSize({ width: 390, height: 844 })
  await openPage(page, '/app/dashboard')
  const trigger = page.getByRole('button', { name: 'Open navigation' })
  await trigger.click()
  await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeHidden()
  await expect(trigger).toBeFocused()
})
