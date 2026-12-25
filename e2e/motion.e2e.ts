import type { Page } from '@playwright/test'

import { apiTrips } from '../src/fixtures/travel/api-example'

import { expect, test } from './authenticated-app.fixture'
import { openAnswer } from './helpers'
import { mockTrips } from './trips-api'

/** Counts every animation and transition that starts, whatever starts it. */
const countMotion = (page: Page) =>
  page.addInitScript(() => {
    const played = new Set<string>()
    Object.assign(window, { played })
    const look = () => {
      for (const motion of document.getAnimations())
        played.add(
          motion instanceof CSSAnimation
            ? motion.animationName
            : motion instanceof CSSTransition
              ? motion.transitionProperty
              : 'script',
        )
      requestAnimationFrame(look)
    }
    look()
  })
const played = (page: Page) =>
  page.evaluate(() => [
    ...(window as unknown as { played: Set<string> }).played,
  ])

test('closing a source gives the focus back at once, and the panel goes @phone', async ({
  page,
}) => {
  // long enough to look during it
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent =
        '.ta-source[data-state="closed"] { animation-duration: 3s !important }'
      document.head.append(style)
    }),
  )
  await openAnswer(page, '/answer?id=ans_climbing')
  const claim = page.locator('.ta-find .ta-claim:visible').first()
  const panel = page.locator('.ta-source')
  await claim.focus()
  await page.keyboard.press('Enter')
  await expect(panel).toHaveAttribute('data-state', 'open')
  await expect(page.getByRole('button', { name: 'Close source' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('data-state', 'closed')
  // still there, with its words, while the reader is back in the answer
  await expect(claim).toBeFocused()
  await expect(panel.locator('blockquote')).toBeVisible()
  // pressed again while it leaves, it comes back
  await page.keyboard.press('Enter')
  await expect(panel).toHaveAttribute('data-state', 'open')
  await expect(page.getByRole('button', { name: 'Close source' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(claim).toBeFocused()
})

test('the trips below a removed one close up', async ({ page }) => {
  await countMotion(page)
  await mockTrips(page, apiTrips())
  await page.goto('/app/trips')
  await page
    .getByRole('button', { name: /^Remove:/ })
    .first()
    .click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect.poll(() => played(page)).toContain('script')
})

test('with reduced motion nothing plays, and everything still happens @phone', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await countMotion(page)
  await mockTrips(page, apiTrips())

  await page.goto('/app/trips')
  await page
    .getByRole('button', { name: /^Remove:/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /^Remove:/ })).toHaveCount(2)
  expect(await played(page)).toEqual([])

  await page.goto('/app/settings?tab=api-credentials')
  await page
    .getByRole('button', { name: /^Actions for/ })
    .first()
    .click()
  await page.getByRole('menuitem').last().click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  expect(await played(page)).toEqual([])

  await page.goto('/')
  await page.getByRole('button', { name: 'July', exact: true }).click()
  await expect(page.getByText('Warmest first in July')).toBeVisible()
  expect(await played(page)).toEqual([])

  await page.goto('/answer?q=found+and+dropped')
  await page.waitForURL(/id=/)
  await page.locator('.ta-find .ta-claim:visible').first().click()
  await expect(page.locator('.ta-source')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.ta-source')).toHaveCount(0)
  expect(await played(page)).toEqual([])
})
