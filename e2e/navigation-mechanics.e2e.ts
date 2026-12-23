import { test, expect } from './authenticated-app.fixture'
import { isPhone } from './helpers'

test('documentation keeps its navigation while switching articles and follows the viewport through the footer', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Uses the desktop sidebar')
  await page.goto('/docs')
  await expect(
    page
      .locator('.dwin > .side')
      .getByRole('link', { name: 'Introduction', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.dhead h1')).toBeVisible()
  const sidebar = await page.locator('.dwin > .side').elementHandle()
  await page
    .locator('.dwin > .side')
    .getByRole('link', { name: 'Getting Started', exact: true })
    .click()
  await expect(page.locator('.dhead h1')).toHaveText('Getting Started')
  expect(await sidebar!.evaluate((element) => element.isConnected)).toBe(true)
  await expect(
    page
      .locator('.dwin > .side')
      .getByRole('link', { name: 'Getting Started', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  // the frame stays still: only the pane holding the article scrolls, and the
  // footer waits under the page until the page's end lifts off it
  const bar = await page.getByRole('banner').boundingBox()
  const sideBefore = await page.locator('.dwin > .side').boundingBox()
  const pane = page.locator('.docs-pane')
  const footer = page.locator('.docs-foot')
  const footerShows = () =>
    footer.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + 24)
      return element.contains(hit)
    })
  expect(await footerShows()).toBe(false)
  const footBefore = await footer.boundingBox()
  await pane.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect
    .poll(() => pane.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(await page.getByRole('banner').boundingBox()).toEqual(bar)
  expect(await page.locator('.dwin > .side').boundingBox()).toEqual(sideBefore)
  // the list's foot stays at the foot of the window, and the footer sits beside the list
  const support = page
    .locator('.dwin > .side')
    .getByRole('link', { name: 'Support', exact: true })
  await expect(support).toBeInViewport()
  const supportBox = await support.boundingBox()
  expect(supportBox!.y + supportBox!.height).toBeGreaterThan(
    (page.viewportSize()?.height ?? 0) - 40,
  )
  await expect.poll(footerShows).toBe(true)
  expect(await footer.boundingBox()).toEqual(footBefore)
  expect(footBefore!.x).toBeGreaterThanOrEqual(
    sideBefore!.x + sideBefore!.width,
  )
  expect(footBefore!.y + footBefore!.height).toBeCloseTo(
    page.viewportSize()?.height ?? 0,
    0,
  )
  // a wheel turn over the still footer scrolls the page back up
  const end = await pane.evaluate((element) => element.scrollTop)
  await page.mouse.move(
    footBefore!.x + footBefore!.width / 2,
    footBefore!.y + footBefore!.height / 2,
  )
  await page.mouse.wheel(0, -300)
  await expect
    .poll(() => pane.evaluate((element) => element.scrollTop))
    .toBeLessThan(end)
  expect(await footer.boundingBox()).toEqual(footBefore)
})

test('the documentation navbar offers Dashboard to someone signed in', async ({
  page,
}) => {
  await page.goto('/docs/getting-started')
  await expect(page.locator('.dhead h1')).toHaveText('Getting Started')
  const banner = page.getByRole('banner')
  await expect(
    banner.getByRole('link', { name: 'Dashboard', exact: true }),
  ).toBeVisible()
  await expect(
    banner.getByRole('link', { name: 'Get Started', exact: true }),
  ).toHaveCount(0)
})

test('legal navigation stays mounted while its article changes', async ({
  page,
}) => {
  await page.goto('/legal/terms')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Terms of Service',
  )
  const navigation = await page
    .getByRole('navigation', { name: 'Legal pages' })
    .elementHandle()
  await page
    .getByRole('navigation', { name: 'Legal pages' })
    .getByRole('link', { name: 'Privacy Policy' })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Privacy Policy',
  )
  expect(await navigation!.evaluate((element) => element.isConnected)).toBe(
    true,
  )
  await expect(
    page
      .getByRole('navigation', { name: 'Legal pages' })
      .getByRole('link', { name: 'Privacy Policy' }),
  ).toHaveAttribute('aria-current', 'page')
})

test('settings scrolls independently and resets its main pane on route navigation', async ({
  page,
}) => {
  // short enough for one section to need scrolling
  await page.setViewportSize({ width: 1440, height: 500 })
  await page.goto('/app/settings')
  await expect(
    page.getByRole('heading', { name: 'Settings', exact: true }),
  ).toBeVisible()
  const main = page.locator('.app-viewport > .app > .main')
  // the section arrives after the header; scroll once the pane can scroll
  await expect
    .poll(() =>
      main.evaluate((element) => {
        element.scrollTop = element.scrollHeight
        return element.scrollTop
      }),
    )
    .toBeGreaterThan(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(
    page
      .locator('.app-viewport .side')
      .getByRole('link', { name: 'Dashboard', exact: true }),
  ).toBeInViewport()
  await page
    .locator('.app-viewport .side')
    .getByRole('link', { name: 'Dashboard', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Dashboard', exact: true }),
  ).toBeVisible()
  await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBe(0)
})

test('entering documentation from a scrolled public page starts at the article and keeps the footer below the viewport @phone', async ({
  page,
}) => {
  await page.goto('/legal/terms')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Terms of Service',
  )
  const link = page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Documentation', exact: true })
  await link.scrollIntoViewIfNeeded()
  await link.click()
  await expect(page.locator('.dhead h1')).toBeVisible()
  await expect
    .poll(() => page.locator('.docs-pane').evaluate((pane) => pane.scrollTop))
    .toBe(0)
  // the footer is out of sight: below the window, or still under the page
  const footer = page.getByRole('contentinfo')
  await expect
    .poll(() =>
      footer.evaluate((element) => {
        const box = element.getBoundingClientRect()
        if (box.y >= innerHeight - 1) return true
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + 24)
        return !element.contains(hit)
      }),
    )
    .toBe(true)
})

test('missing legal and documentation articles keep their navigation beside the error', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone has them above the page')
  await page.goto('/legal/missing-mechanical-test')
  await expect(
    page.getByRole('heading', { name: 'Page Not Found' }),
  ).toBeVisible()
  const navigation = await page
    .getByRole('navigation', { name: 'Legal pages' })
    .boundingBox()
  const error = await page.locator('.legal > .doc').boundingBox()
  expect(error!.x).toBeGreaterThan(navigation!.x)
  expect(Math.abs(error!.y - navigation!.y)).toBeLessThan(10)
  // Safari reports a prefetch cut off by the next address as an error
  await page.waitForLoadState('networkidle')
  await page.goto('/docs/missing-mechanical-test')
  await expect(
    page.getByRole('heading', { name: 'Page Not Found' }),
  ).toBeVisible()
  await expect(
    page
      .locator('.dwin > .side')
      .getByRole('link', { name: 'Getting Started', exact: true }),
  ).toBeVisible()
})
