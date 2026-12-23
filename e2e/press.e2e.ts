import type { Locator, Page } from '@playwright/test'

import { expect, test } from './authenticated-app.fixture'
import { bounds, isPhone, openPage } from './helpers'

/** From here on the server answers no page request, so nothing may wait for one. */
const holdPages = (page: Page) => page.route(/[?&]_rsc=/, () => {})

const pressOn = async (page: Page, target: Locator) => {
  const box = await bounds(target)
  await page.mouse.move(box.x + 12, box.y + box.height / 2)
  await page.mouse.down()
}

test('the order of the goals changes without the server, and Back returns to the one before', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone shows no Updated column')
  await openPage(page, '/app/goals')
  await holdPages(page)
  const asked: string[] = []
  page.on('request', (request) => {
    // the sidebar may still be loading its pages ahead, this one among them
    if (request.headers()['next-router-prefetch']) return
    if (request.url().includes('_rsc=')) asked.push(request.url())
  })
  const table = page.getByRole('table', { name: 'Law of 100' })
  const title = table.getByRole('columnheader', { name: /^Title/ })
  const progress = table.getByRole('columnheader', { name: /^Progress/ })
  await title.getByRole('button').click()
  await expect(page).toHaveURL(/\?sort=title$/)
  await expect(title).toHaveAttribute('aria-sort', 'ascending')
  await progress.getByRole('button').click()
  await expect(page).toHaveURL(/\?sort=progress$/)
  await page.goBack()
  await expect(page).toHaveURL(/\?sort=title$/)
  await expect(title).toHaveAttribute('aria-sort', 'ascending')
  await page.goBack()
  await expect(page).toHaveURL(/\/app\/goals$/)
  await expect(
    table.getByRole('columnheader', { name: /^Updated/ }),
  ).toHaveAttribute('aria-sort', 'descending')
  expect(asked).toEqual([])
})

test('the billing interval changes on the press', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A press is a mouse’s')
  await openPage(page, '/app/billing')
  const yearly = page.getByRole('button', { name: /^Yearly/ })
  await pressOn(page, yearly)
  await expect(yearly).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('$279')).toBeVisible()
  await page.mouse.up()
  await expect(yearly).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Monthly' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('$29', { exact: true })).toBeVisible()
})

test('a section of Settings opens on the press, once, and Back returns to the one before', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A press is a mouse’s')
  await openPage(page, '/app/settings')
  await holdPages(page)
  const entries = await page.evaluate(() => history.length)
  const sections = page.getByRole('navigation', { name: 'Settings sections' })
  const section = sections.getByRole('link', { name: 'Sessions' })
  await pressOn(page, section)
  await expect(section).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveURL(/\?tab=sessions$/)
  await expect(page.locator('#sessions')).toBeVisible()
  await page.mouse.up()
  expect(await page.evaluate(() => history.length)).toBe(entries + 1)
  // the keyboard acts on Enter, and a list's own address goes with it
  await sections.getByRole('link', { name: 'API keys' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\?tab=api-credentials$/)
  await page.getByRole('button', { name: 'Show revoked and expired' }).click()
  await expect(page).toHaveURL(/availability=all/)
  await pressOn(page, sections.getByRole('link', { name: 'Account' }))
  await page.mouse.up()
  await expect(page).toHaveURL(/\/app\/settings$/)
  await expect(page.locator('#methods')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/availability=all/)
  await expect(page.locator('#api')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\?tab=sessions$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/app\/settings$/)
  await expect(page.locator('#profile')).toBeVisible()
})

test('a page of the docs, a heading and a policy open on the press', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A press is a mouse’s')
  await page.goto('/docs')
  const side = page.locator('.dwin > .side')
  const article = side.getByRole('link', { name: 'Getting Started' })
  await pressOn(page, article)
  await expect(article).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveURL(/\/docs\/getting-started$/)
  await page.mouse.up()
  const heading = page
    .getByRole('navigation', { name: 'Table of contents' })
    .getByRole('link', { name: 'Send a request' })
  await pressOn(page, heading)
  await expect(heading).toHaveAttribute('aria-current', 'location')
  await expect(page).toHaveURL(/#send-a-request$/)
  await page.mouse.up()
  await pressOn(page, side.getByRole('link', { name: 'Privacy Policy' }))
  await expect(page).toHaveURL(/\/legal\/privacy$/)
  await page.mouse.up()
  const policy = page
    .getByRole('navigation', { name: 'Legal pages' })
    .getByRole('link', { name: 'Cookie Policy' })
  await pressOn(page, policy)
  await expect(policy).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveURL(/\/legal\/cookies$/)
  await page.mouse.up()
})

test('a row of the big table waits for the release', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A press is a mouse’s')
  await openPage(page, '/app/goals')
  await pressOn(page, page.locator('main tbody .c-name a').first())
  await page.mouse.move(5, 500)
  await page.mouse.up()
  await expect(page).toHaveURL(/\/app\/goals$/)
})

test('a goal is read once the mouse rests on it, not when it passes', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Resting is a mouse’s')
  await openPage(page, '/app/goals')
  const read: string[] = []
  page.on('request', (request) => {
    if (/\/v1\/goals\/[^/?]+$/.test(request.url())) read.push(request.url())
  })
  const link = page.getByRole('link', { name: 'Practice jazz standards' })
  const box = await bounds(link)
  await page.evaluate(
    ([x, y]) => {
      // over and off again within one frame
      const under = document.elementFromPoint(x, y)!
      const init = { bubbles: true, pointerType: 'mouse' }
      under.dispatchEvent(new PointerEvent('pointerover', init))
      under.dispatchEvent(new PointerEvent('pointerout', init))
    },
    [box.x + 5, box.y + box.height / 2] as const,
  )
  await page.waitForTimeout(150)
  expect(read).toEqual([])
  await page.mouse.move(box.x + 5, box.y + box.height / 2)
  await expect.poll(() => read.length).toBe(1)
  await expect(page).toHaveURL(/\/app\/goals$/)
  // opening it uses what was read
  await link.click()
  await expect(page.getByRole('heading', { name: 'Steps' })).toBeVisible()
  expect(read).toHaveLength(1)
})

test('a tap on a policy opens it @phone', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), 'taps are for touch screens')
  await page.goto('/legal/terms')
  await page
    .getByRole('navigation', { name: 'Legal pages' })
    .getByRole('link', { name: 'Privacy Policy' })
    .tap()
  await expect(page).toHaveURL(/\/legal\/privacy$/)
})

/**
 * The room a pane keeps beside its page, and a plain box's scrollbar to compare
 * it with: macOS draws scrollbars over the page when no mouse is connected, and
 * then they take no room.
 */
const scrollbarRoom = (pane: Locator) =>
  pane.evaluate((element: HTMLElement) => {
    const box = document.createElement('div')
    box.style.cssText =
      'position:fixed;width:100px;height:50px;overflow-y:scroll'
    document.body.append(box)
    const plain = box.offsetWidth - box.clientWidth
    box.remove()
    return {
      plain,
      pane: element.offsetWidth - element.clientWidth,
      gutter: getComputedStyle(element).scrollbarGutter,
      window: getComputedStyle(document.documentElement).scrollbarGutter,
      scrolls: element.scrollHeight > element.clientHeight,
      end: element.getBoundingClientRect().right,
    }
  })

test('a page long enough to scroll stands where a short one does', async ({
  page,
}) => {
  const main = page.locator('.app-viewport > .app > .main')
  const lefts: number[] = []
  for (const [height, scrolls] of [
    [1000, false],
    [420, true],
  ] as const) {
    await page.setViewportSize({ width: 1440, height })
    await openPage(page, '/app/billing')
    lefts.push((await bounds(page.locator('main h1'))).x)
    const room = await scrollbarRoom(main)
    expect(room.scrolls).toBe(scrolls)
    // kept once, by the pane, at the window's edge
    expect(room.pane).toBe(room.plain)
    expect(room.gutter).toBe('stable')
    expect(room.window).toBe('auto')
    expect(room.end).toBe(1440)
  }
  expect(lefts[0]).toBe(lefts[1])
})

test('the docs keep the scrollbar’s room in their pane', async ({
  page,
}, testInfo) => {
  test.skip(
    isPhone(testInfo),
    'A phone’s window is narrower than the one measured',
  )
  await page.goto('/docs')
  await expect(page.locator('.dhead h1')).toBeVisible()
  const room = await scrollbarRoom(page.locator('.docs-pane'))
  expect(room.pane).toBe(room.plain)
  expect(room.gutter).toBe('stable')
  expect(room.window).toBe('auto')
  expect(room.end).toBe(1440)
})

test('a double click opens a section or a heading once', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A press is a mouse’s')
  const steps = () => page.evaluate(() => history.length)
  await openPage(page, '/app/settings')
  const before = await steps()
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('link', { name: 'Sessions' })
    .dblclick()
  await expect(page.locator('#sessions')).toBeVisible()
  expect(await steps()).toBe(before + 1)
  await page.goBack()
  await expect(page.locator('#profile')).toBeVisible()
  await page.goto('/docs/getting-started')
  const contents = page.getByRole('navigation', { name: 'Table of contents' })
  const opened = await steps()
  await contents.getByRole('link', { name: 'Send a request' }).dblclick()
  await expect(page).toHaveURL(/#send-a-request$/)
  expect(await steps()).toBe(opened + 1)
})
