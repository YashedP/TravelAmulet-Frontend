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
  // On Linux a headless browser hides the scrollbar and still keeps its room.
  expect(room.pane).toBeGreaterThanOrEqual(room.plain)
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
