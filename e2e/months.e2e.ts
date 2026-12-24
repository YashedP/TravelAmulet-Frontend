import type { Page } from '@playwright/test'

import { expect, test } from './authenticated-app.fixture'
import { bounds, isPhone, touch } from './helpers'

const written = '/answer?id=ans_climbing'
const search = `/answer?${new URLSearchParams({ q: 'model away' })}`
const place = '/place/hampi?answer=ans_climbing&month=2'

const month = (page: Page) =>
  page.locator('.ta-month output').filter({ visible: true }).first()
const year = (page: Page) => page.locator('.ta-strip, .ta-plot').first()
const order = (page: Page) =>
  page
    .locator('[data-place]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-place')))
/** The middle of one month in the first year of the page. */
async function middleOf(page: Page, at: number) {
  const box = await bounds(year(page))
  return {
    x: box.x + (box.width * (at + 0.5)) / 12,
    y: box.y + box.height / 2,
    column: box.width / 12,
  }
}
/** The month the first frame stands on, once it has stopped. */
const framed = (page: Page) =>
  page
    .locator('.ta-frame')
    .first()
    .evaluate((frame) => {
      const track = frame.parentElement!.getBoundingClientRect()
      const box = frame.getBoundingClientRect()
      return ((box.left - track.left) / track.width) * 12
    })

test('a swipe that starts on a year scrolls the page and chooses nothing @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'needs a touch screen')
  for (const path of ['/', search, written, place]) {
    await page.goto(path)
    await expect(year(page)).toBeVisible()
    const before = await month(page).textContent()
    const rows = await order(page)
    await year(page).evaluate((strip) =>
      strip.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
    const top = await page.evaluate(() => window.scrollY)
    // a month other than the one that is shown
    const { x, y } = await middleOf(page, before === 'December' ? 5 : 11)
    const finger = await touch(page, { x, y }, { x: 6, y: -180 })
    await finger.release()
    await expect
      .poll(() => page.evaluate(() => window.scrollY), path)
      .toBeGreaterThan(top + 100)
    await expect(month(page), path).toHaveText(before!)
    expect(await order(page), path).toEqual(rows)
  }
})

test('a finger taps a month, and a sideways drag chooses on release @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'needs a touch screen')
  await page.goto('/')
  await year(page).scrollIntoViewIfNeeded()
  const january = await middleOf(page, 0)
  await page.touchscreen.tap(january.x, january.y)
  await expect(month(page)).toHaveText('January')
  // the rows slide to their new order first
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished)),
  )
  const rows = await order(page)
  const from = await middleOf(page, 3)
  const finger = await touch(page, from, { x: from.column * 3, y: 4 })
  await expect.poll(() => framed(page)).toBeCloseTo(6, 1)
  await expect(month(page)).toHaveText('January')
  expect(await order(page)).toEqual(rows)
  await finger.release()
  await expect(month(page)).toHaveText('July')
  expect(await order(page)).not.toEqual(rows)
})

test('a mouse follows the same rule, and may let go outside the year', async ({
  page,
}) => {
  await page.goto(written)
  await expect(month(page)).toHaveText('February')
  const from = await middleOf(page, 3)
  // a press alone, or a move down the page, is not a choice
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await expect(month(page)).toHaveText('February')
  await page.mouse.move(from.x + 4, from.y + 60, { steps: 4 })
  await page.mouse.up()
  await expect(month(page)).toHaveText('February')
  expect(await framed(page)).toBeCloseTo(1, 1)

  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + from.column * 3, from.y + 5, { steps: 6 })
  await expect.poll(() => framed(page)).toBeCloseTo(6, 1)
  await expect(month(page)).toHaveText('February')
  // the drag goes on beyond the strip
  await page.mouse.move(from.x + from.column * 4, from.y + 90)
  await page.mouse.up()
  await expect(month(page)).toHaveText('August')
  // hovering afterwards moves nothing
  await page.mouse.move(from.x, from.y, { steps: 4 })
  await expect(month(page)).toHaveText('August')
  await page.mouse.click(from.x, from.y)
  await expect(month(page)).toHaveText('April')
})

for (const [name, path] of Object.entries({
  home: '/',
  'search results': search,
  'a written answer': written,
  'a place': place,
}))
  test(`the stepper stays under the pointer: ${name} @phone`, async ({
    page,
  }) => {
    await page.goto(path)
    const next = page.getByRole('button', { name: 'Next month' })
    await next.scrollIntoViewIfNeeded()
    const box = await bounds(next)
    const names: (string | null)[] = []
    for (let press = 0; press < 12; press++) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      names.push(await month(page).textContent())
    }
    expect(new Set(names).size).toBe(12)
  })

test('the way back to the asked month returns the focus @phone', async ({
  page,
}) => {
  await page.goto('/answer?id=ans_aurora')
  const status = page.locator('p[role="status"]')
  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(status).toContainText('Temperatures are for January.')
  const back = page.getByRole('button', { name: 'Back to the whole year' })
  await back.press('Enter')
  await expect(back).toBeHidden()
  await expect(status).not.toContainText('Temperatures')
  await expect(
    page.getByRole('button', { name: 'Previous month' }),
  ).toBeFocused()
})
