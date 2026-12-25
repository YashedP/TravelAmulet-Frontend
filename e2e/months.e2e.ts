import type { Page } from '@playwright/test'

import { expect, test } from './authenticated-app.fixture'
import { bounds, isPhone, touch, openReady } from './helpers'

const written = '/answer?id=ans_climbing'
const search = `/answer?${new URLSearchParams({ q: 'model away' })}`
const place = '/place/hampi?answer=ans_climbing&month=2'

/** The stepper's month, or the pressed one above the home page's table. */
const month = (page: Page) =>
  page
    .locator('.ta-month output, .ta-months [aria-pressed="true"] .sr-only')
    .filter({ visible: true })
    .first()
/** The first year that belongs to it; the home page's example has its own. */
const year = (page: Page) =>
  page
    .locator('.ta-strip, .ta-plot')
    .and(page.locator(':not(.ta-real *)'))
    .first()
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
    .locator('.ta-frame:not(.ta-real *)')
    .filter({ visible: true })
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
    await openReady(page, path)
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
  await openReady(page, written)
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

test('the home year has twelve buttons that finger, mouse and keyboard share @phone', async ({
  page,
}, testInfo) => {
  await page.goto('/')
  const months = page.getByRole('toolbar', { name: 'Month' })
  await expect(months.getByRole('button')).toHaveCount(12)
  const choose = (name: string) =>
    months.getByRole('button', { name, exact: true })
  const heading = (name: string) =>
    page.getByRole('heading', { name: `Warmest first in ${name}` })
  const inOrder = async (at: number) => {
    const highs = (
      await page.locator('[data-place]').filter({ visible: true }).all()
    ).map((row) => row.locator('.ta-cell b').nth(at).textContent())
    const numbers = (await Promise.all(highs)).map(Number)
    expect(numbers).toEqual(numbers.toSorted((a, b) => b - a))
  }
  await choose('July').click()
  await expect(heading('July')).toBeVisible()
  await expect(choose('July')).toHaveAttribute('aria-pressed', 'true')
  await inOrder(6)
  // the arrows only move, and go around the end
  await page.keyboard.press('ArrowLeft')
  await expect(choose('June')).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowLeft')
  await expect(choose('December')).toBeFocused()
  await expect(heading('July')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(heading('December')).toBeVisible()
  await inOrder(11)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect(heading('January')).toBeVisible()

  const rows = page.locator('[data-place]').filter({ visible: true })
  const more = page.getByRole('button', { name: /^Show all \d+ places$/ })
  if (!isPhone(testInfo)) {
    await expect(more).toBeHidden()
    await expect(rows).toHaveCount(await page.locator('[data-place]').count())
    return
  }
  // from the warmest to the coldest, not the warmest six
  await expect(rows).toHaveCount(6)
  await more.click()
  await expect(rows).toHaveCount(await page.locator('[data-place]').count())
  await choose('August').click()
  await inOrder(7)
})

for (const [name, path] of Object.entries({
  'search results': search,
  'a written answer': written,
  'a place': place,
}))
  test(`the stepper stays under the pointer: ${name} @phone`, async ({
    page,
  }) => {
    await openReady(page, path)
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
  await openReady(page, '/answer?id=ans_aurora')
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
