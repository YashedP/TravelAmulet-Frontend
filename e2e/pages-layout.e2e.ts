import type { Page } from '@playwright/test'

import { appOrigin, expect, goals, test } from './authenticated-app.fixture'
import { apiOrigin, bounds, corsHeaders, isPhone, openPage } from './helpers'

/** Where the last words of each element end, not its box. */
const wordsEnds = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements.map((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getBoundingClientRect().right
    }),
  )

const expectOn = (ends: number[], edge: number) => {
  expect(ends.length).toBeGreaterThan(0)
  for (const end of ends) expect(Math.abs(end - edge)).toBeLessThanOrEqual(1)
}

test('recent goals and the totals beside them start level, in rows of one height', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'One column on a phone')
  await openPage(page, '/app/dashboard')
  const list = await bounds(page.locator('main .blk').first())
  const total = await bounds(page.locator('.goal-totals .blk').first())
  expect(Math.abs(list.y - total.y)).toBeLessThanOrEqual(0.5)
  expect((await bounds(page.locator('main .goal-row').first())).height).toBe(36)
  await openPage(page, '/app/goals')
  expect((await bounds(page.locator('main tbody .row').first())).height).toBe(
    36,
  )
  expect((await bounds(page.locator('main .row.hd'))).height).toBe(30)
})

test('progress ends on the card’s edge, and every track is one length @phone', async ({
  page,
}, testInfo) => {
  // one goal at 47 and one at 100, the widest count there is
  await openPage(page, '/app/dashboard')
  const card = await bounds(page.locator('main .blk').first())
  expectOn(
    await wordsEnds(page, 'main .goal-row .goal-progress-count'),
    card.x + card.width - 18,
  )
  if (isPhone(testInfo)) {
    await openPage(page, '/app/goals')
    const list = await bounds(page.locator('main .blk'))
    expectOn(
      await wordsEnds(page, 'main tbody .goal-progress-count'),
      list.x + list.width - 18,
    )
    return
  }
  const lengths = await page
    .locator('main .goal-progress-track')
    .evaluateAll((tracks) =>
      tracks.map((track) => track.getBoundingClientRect().width),
    )
  expect(new Set(lengths).size, lengths.join(', ')).toBe(1)
})

test('the last column ends on the card’s edge, whatever width the others are given', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone keeps two columns')
  await openPage(page, '/app/goals')
  const edge = async () => {
    const card = await bounds(page.locator('main .blk'))
    return card.x + card.width - 18
  }
  const updated = 'main tbody .goal-updated'
  expectOn(await wordsEnds(page, updated), await edge())
  const handle = page.getByRole('separator', { name: 'Resize Title' })
  for (let press = 0; press < 12; press++) await handle.press('ArrowLeft')
  expect(
    (await bounds(page.locator('main tbody .goal-name').first())).width,
  ).toBeLessThan(500)
  expectOn(await wordsEnds(page, updated), await edge())
  // the order still changes from the column's own name, beside its handle
  await page.getByRole('button', { name: 'Title', exact: true }).click()
  await page.getByRole('button', { name: 'Updated' }).click()
  await expect(page).toHaveURL(/\?sort=recent$/)
  // a narrower window drops the date, and the state takes the edge
  await page.setViewportSize({ width: 880, height: 900 })
  expectOn(await wordsEnds(page, 'main tbody .state'), await edge())
})

test('a goal in progress goes without saying, except to a screen reader', async ({
  page,
}) => {
  for (const [path, row] of [
    ['/app/dashboard', 'main .goal-row'],
    ['/app/goals', 'main tbody .row'],
  ]) {
    await openPage(page, path)
    await expect(page.locator(row)).toHaveCount(2)
    await expect(page.locator(`${row} .state`)).toHaveText(['Completed'])
    await expect(page.locator(row).first()).toContainText('Active')
  }
})

test('no two column names run into each other @phone', async ({ page }) => {
  await openPage(page, '/app/goals')
  const names = await page.locator('.row.hd > th').evaluateAll((cells) =>
    cells
      .filter((cell) => getComputedStyle(cell).display !== 'none')
      .map((cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell.firstChild!)
        const { left, right } = range.getBoundingClientRect()
        return { left, right }
      }),
  )
  expect(names.length).toBeGreaterThan(1)
  names
    .slice(1)
    .forEach((next, index) =>
      expect(next.left - names[index].right).toBeGreaterThanOrEqual(8),
    )
})

test('a note runs the width of its card', async ({ page }) => {
  await page.route(`${apiOrigin}/v1/goals/goal-one`, (route) =>
    route.fulfill({
      headers: corsHeaders(appOrigin),
      json: {
        goal: goals[0],
        entries: [
          {
            id: 'entry-1',
            goal_id: 'goal-one',
            step: 1,
            completed: true,
            note: 'Slow tempo.',
            completed_at: goals[0].created_at,
            created_at: goals[0].created_at,
          },
        ],
      },
    }),
  )
  await openPage(page, '/app/goals/goal-one')
  const note = await bounds(page.locator('main .goal-detail-note'))
  const card = await bounds(page.locator('main .blk:has(.goal-detail-note)'))
  expect(note.width).toBeCloseTo(card.width - 12, 0)
})
