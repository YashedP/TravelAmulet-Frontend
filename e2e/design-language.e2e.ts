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
  openPage,
} from './helpers'

const guest = guestSession
const surfaces = [
  '/app/trips',
  '/app/trips/trip-japan',
  '/app/settings',
  '/docs/introduction',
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
