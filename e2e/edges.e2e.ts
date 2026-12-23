import type { Page } from '@playwright/test'

import { expect, test } from './authenticated-app.fixture'

/** Where an element's own words start and end. */
const words = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const box = range.getBoundingClientRect()
      return { left: box.left, right: box.right }
    })

test('a policy’s title and clauses start on one edge @phone', async ({
  page,
}) => {
  await page.goto('/legal/terms')
  await expect(page.locator('.clause h2').first()).toBeVisible()
  expect((await words(page, '.doc h1')).left).toBeCloseTo(
    (await words(page, '.clause h2')).left,
    0,
  )
})
