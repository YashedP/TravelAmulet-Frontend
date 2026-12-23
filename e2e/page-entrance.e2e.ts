import { test, expect } from './authenticated-app.fixture'
import { apiOrigin, bounds, isPhone, openPage, settle } from './helpers'

const titled = [
  ['/app/dashboard', 'Dashboard'],
  ['/app/goals', 'Law of 100'],
] as const

// Track entrances as navigation happens, rather than restating CSS token values.
test('keeps the sidebar mounted and still as pages arrive', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Uses the desktop sidebar')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const state = window as unknown as { side: number; pages: number }
    state.side = 0
    state.pages = 0
    document.addEventListener('animationstart', (event) => {
      const target = event.target as Element
      if (target.closest('aside.side')) state.side++
      if (
        target.matches('[data-app-page-width]') &&
        event.animationName === 'arrive'
      )
        state.pages++
    })
  })
  await openPage(page, '/app/dashboard')
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' })
  const handle = await sidebar.elementHandle()
  for (const [name, route] of [
    ['Goals', '/app/goals'],
    ['Settings', '/app/settings'],
    ['Billing', '/app/billing'],
  ]) {
    await sidebar.getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(route + '$'))
    await settle(page)
  }
  expect(await handle!.evaluate((element) => element.isConnected)).toBe(true)
  const counts = await page.evaluate(() => {
    const state = window as unknown as { side: number; pages: number }
    return { side: state.side, pages: state.pages }
  })
  expect(counts.side).toBe(0)
  expect(counts.pages).toBeGreaterThanOrEqual(4)
})

for (const [route, title] of titled) {
  test(`keeps the ${title} title still from its loading state to its content`, async ({
    page,
  }) => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    await page.route(`${apiOrigin}/v1/**`, async (route) => {
      if (new URL(route.request().url()).pathname !== '/v1/session') await gate
      await route.fallback()
    })
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    const heading = page.locator('h1', { hasText: title }).first()
    // still loading: the data is not there yet
    const busy = page.locator(
      'main [aria-busy="true"], main [aria-label^="Loading"]',
    )
    await expect(busy.first()).toBeAttached()
    await expect(heading).toBeVisible()
    const loading = await bounds(heading)
    const loadingPage = await bounds(page.locator('[data-app-page-width]'))
    release()
    await expect(busy).toHaveCount(0)
    await page.evaluate(() =>
      Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => {})),
      ),
    )
    const loaded = await bounds(
      page.getByRole('heading', { level: 1, name: title }),
    )
    const loadedPage = await bounds(page.locator('[data-app-page-width]'))
    expect(Math.round(loadedPage.x), 'page x').toBe(Math.round(loadingPage.x))
    expect(Math.round(loadedPage.width), 'page width').toBe(
      Math.round(loadingPage.width),
    )
    expect(Math.round(loaded.x), 'title x').toBe(Math.round(loading.x))
    expect(Math.round(loaded.y), 'title y').toBe(Math.round(loading.y))
  })
}

test('keeps goal detail bounds and its header fixed while the goal loads', async ({
  page,
}) => {
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`${apiOrigin}/v1/goals/goal-one`, async (route) => {
    await gate
    await route.fallback()
  })
  await page.goto('/app/goals/goal-one', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.detail-sk-title')).toBeVisible()
  const heading = page.locator('main h1')
  const loading = await bounds(heading)
  const loadingPage = await bounds(page.locator('[data-app-page-width]'))
  release()
  await expect(
    page.getByRole('heading', { level: 1, name: /Practice jazz standards/ }),
  ).toBeVisible()
  await settle(page)
  const loaded = await bounds(heading)
  const loadedPage = await bounds(page.locator('[data-app-page-width]'))
  expect(Math.round(loaded.x)).toBe(Math.round(loading.x))
  expect(Math.round(loaded.y)).toBe(Math.round(loading.y))
  expect(Math.round(loadedPage.x)).toBe(Math.round(loadingPage.x))
  expect(Math.round(loadedPage.width)).toBe(Math.round(loadingPage.width))
})
