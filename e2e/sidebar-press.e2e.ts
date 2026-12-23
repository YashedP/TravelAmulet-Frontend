import type { Page } from '@playwright/test'

import { expect, test } from './authenticated-app.fixture'
import { bounds, isPhone, openPage } from './helpers'

const row = (page: Page, name: string) =>
  page.locator('.side').getByRole('link', { name, exact: true })

const middle = async (page: Page, name: string) => {
  const box = await bounds(row(page, name))
  return [box.x + box.width / 2, box.y + box.height / 2] as const
}

/** Records every distinct set of selected rows, frame by frame. */
const watchSelection = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { selections: seen })
    const read = () => {
      const now = [...document.querySelectorAll('.side [aria-current="page"]')]
        .map((element) => element.textContent)
        .join('+')
      if (seen.at(-1) !== now) seen.push(now)
      requestAnimationFrame(read)
    }
    read()
  })
const selections = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { selections: string[] }).selections,
  )

test('a press selects the row and opens its page before the release', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone has a drawer')
  await openPage(page, '/app/dashboard')
  await watchSelection(page)
  await page.mouse.move(...(await middle(page, 'Goals')))
  await page.mouse.down()
  await expect(page).toHaveURL(/\/app\/goals$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Law of 100' }),
  ).toBeVisible()
  const entries = await page.evaluate(() => history.length)
  await page.mouse.up()
  await expect(row(page, 'Goals')).toHaveAttribute('aria-current', 'page')
  expect(await selections(page)).toEqual(['Dashboard', 'Goals'])
  // the release does not open it a second time
  expect(await page.evaluate(() => history.length)).toBe(entries)
  await page.goBack()
  await expect(page).toHaveURL(/\/app\/dashboard$/)
  await expect(row(page, 'Dashboard')).toHaveAttribute('aria-current', 'page')
})

test('the highlight waits on the latest row while a slow page loads', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone has a drawer')
  // hold every page's data, warmed ahead or not
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/[?&]_rsc=/, async (route) => {
    await held
    await route.continue().catch(() => {})
  })
  await openPage(page, '/app/dashboard')
  await watchSelection(page)
  for (const name of ['Goals', 'Billing']) {
    await page.mouse.move(...(await middle(page, name)))
    await page.mouse.down()
    await page.mouse.up()
    await expect(row(page, name)).toHaveAttribute('aria-current', 'page')
  }
  await expect(page).toHaveURL(/\/app\/dashboard$/)
  release()
  await expect(page).toHaveURL(/\/app\/billing$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Billing' }),
  ).toBeVisible()
  expect(await selections(page)).toEqual(['Dashboard', 'Goals', 'Billing'])
})

test('the keyboard opens a row, and a modified click stays the browser’s', async ({
  page,
  context,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone has a drawer')
  await openPage(page, '/app/dashboard')
  await row(page, 'Goals').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/app\/goals$/)
  const opened = context.waitForEvent('page')
  await row(page, 'Billing').click({ modifiers: ['ControlOrMeta'] })
  await (await opened).close()
  await expect(page).toHaveURL(/\/app\/goals$/)
  await expect(row(page, 'Goals')).toHaveAttribute('aria-current', 'page')
  await expect(row(page, 'Billing')).toHaveCSS('cursor', 'default')
  // the name does not look like a row, so the hand says it opens a page
  await expect(page.locator('.side .brand')).toHaveCSS('cursor', 'pointer')
})

test('a tap in the drawer opens the page and closes the drawer @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'the drawer is for narrow windows')
  await openPage(page, '/app/dashboard')
  await page.getByRole('button', { name: 'Open navigation' }).tap()
  await row(page, 'Goals').tap()
  await expect(page).toHaveURL(/\/app\/goals$/)
  await expect(page.locator('.side.is-open')).toHaveCount(0)
})
