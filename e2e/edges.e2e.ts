import type { Page } from '@playwright/test'

import { expect, test } from './authenticated-app.fixture'
import { apiOrigin, bounds, isPhone, openPage, corsHeaders } from './helpers'
import { appOrigin, authenticatedSession } from './authenticated-app.fixture'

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

const card = '.blk, .srow, .goal-detail-lead'

// what stands on each edge: left by its words or its box, right the same
const pages = [
  [
    'Dashboard',
    '/app/dashboard',
    ['main .sec-head .label', 'main .goal-row .strong'],
    ['main .goal-row .goal-progress-count'],
  ],
  [
    'Goals',
    '/app/goals',
    ['main tbody .c-name a'],
    ['main .head .actions', 'main tbody .row'],
  ],
  [
    'a goal',
    '/app/goals/goal-one',
    [
      'main .goal-detail-lead .label',
      'main .goal-detail-step-grid',
      'main .sec-head .label',
      'main .facts dt',
    ],
    ['main .goal-detail-step-grid', 'main .goal-detail-lead .fig'],
  ],
  [
    'Billing',
    '/app/billing',
    ['main .srow h3', 'main .billing-plans-head h2'],
    ['main .billing-current', 'main .billing-plans-head .seg'],
  ],
] as const

for (const [name, path, starts, ends] of pages)
  for (const width of [1440, 1010])
    test(`${name} keeps one edge at each side at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await openPage(page, path)
      const block = await bounds(page.locator('main').locator(card).first())
      const left = block.x + 18
      const right = block.x + block.width - 18
      expect((await words(page, 'main h1')).left, 'the title').toBeCloseTo(
        left,
        0,
      )
      for (const start of starts)
        expect((await words(page, start)).left, start).toBeCloseTo(left, 0)
      for (const end of ends) {
        // a row runs past the edge; its last cell's words end on it
        const at =
          end === 'main tbody .row'
            ? (await words(page, 'main tbody .goal-updated')).right
            : (await words(page, end)).right
        expect(at, end).toBeCloseTo(right, 0)
      }
    })

test('quiet buttons put their words or icon on the edge', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Measured where the edge is inside the card')
  await openPage(page, '/app/dashboard')
  const list = await bounds(page.locator('main .blk').first())
  expect((await words(page, 'main .sec-head .btn')).right).toBeCloseTo(
    list.x + list.width - 18,
    0,
  )
  await openPage(page, '/app/goals/goal-one')
  const lead = await bounds(page.locator('main .goal-detail-lead'))
  const arrow = await bounds(page.locator('main .goal-detail-back svg'))
  expect(arrow.x).toBeCloseTo(lead.x + 18, 0)
  const dots = await page
    .getByRole('button', { name: 'Open goal actions' })
    .locator('circle')
    .evaluateAll((circles) =>
      Math.max(
        ...circles.map((circle) => circle.getBoundingClientRect().right),
      ),
    )
  expect(Math.abs(lead.x + lead.width - 18 - dots)).toBeLessThanOrEqual(1.5)
})

test('an alert starts and ends where the list under it does', async ({
  page,
}) => {
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({
      headers: corsHeaders(appOrigin),
      json: {
        ...authenticatedSession,
        entitlements: { ...authenticatedSession.entitlements, goal_limit: 1 },
      },
    }),
  )
  await openPage(page, '/app/goals')
  const icon = await bounds(page.locator('main .alert > svg'))
  expect(icon.x).toBeCloseTo(
    (await words(page, 'main tbody .c-name a')).left,
    0,
  )
})

test('one goal stands in the same place while it loads', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(`${apiOrigin}/v1/session`, async (route) => {
    await held
    await route.fallback()
  })
  await page.goto('/app/goals/goal-one')
  const loading = await bounds(page.getByLabel('Loading app'))
  release()
  await expect(page.locator('main .goal-detail-lead .fig')).toBeVisible()
  const loaded = await bounds(page.locator('main .pg-goal-detail'))
  expect([loaded.x, loaded.width]).toEqual([loading.x, loading.width])
})

test('phone titles and controls share one edge, and labels another @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'A phone’s layout')
  const starts: number[] = []
  const labels: number[] = []
  for (const [path, label] of [
    ['/app/dashboard', 'main .sec-head .label'],
    ['/app/goals', 'main tbody .c-name a'],
    ['/app/goals/goal-one', 'main .sec-head .label'],
    ['/app/billing', 'main .billing-plans-head h2'],
    ['/app/settings', ''],
  ]) {
    await openPage(page, path)
    starts.push(Math.round((await words(page, 'main h1')).left))
    if (label) labels.push(Math.round((await words(page, label)).left))
  }
  await openPage(page, '/app/goals')
  const block = await bounds(page.locator('main .blk'))
  starts.push(Math.round((await bounds(page.locator('main .head .actions'))).x))
  await openPage(page, '/app/goals/goal-one')
  starts.push(
    Math.round((await bounds(page.locator('main .goal-detail-back svg'))).x),
  )
  expect(new Set(starts), starts.join(', ')).toEqual(
    new Set([Math.round(block.x)]),
  )
  expect(new Set(labels), labels.join(', ')).toEqual(
    new Set([Math.round(block.x + 18)]),
  )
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
