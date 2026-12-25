import type { Page } from '@playwright/test'

import { test, expect } from './authenticated-app.fixture'
import { isPhone } from './helpers'

const docsPages = (page: Page) =>
  page.getByRole('navigation', { name: 'Docs pages' })

test('the docs keep their list while switching pages, in the frame of the site @phone', async ({
  page,
}) => {
  await page.goto('/docs')
  const link = (name: string) =>
    docsPages(page).getByRole('link', { name, exact: true })
  await expect(link('Introduction')).toHaveAttribute('aria-current', 'page')
  const list = await docsPages(page).elementHandle()
  await link('Getting Started').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Getting Started',
  )
  expect(await list!.evaluate((element) => element.isConnected)).toBe(true)
  await expect(link('Getting Started')).toHaveAttribute('aria-current', 'page')
  // the same links as on every other page, and the page itself scrolls
  const frame = async () => [
    await page.getByRole('banner').getByRole('link').allInnerTexts(),
    await page.getByRole('contentinfo').getByRole('link').allInnerTexts(),
  ]
  const docs = await frame()
  await page.getByRole('contentinfo').scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await page.goto('/how-it-works')
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'Saved trips' }),
  ).toBeVisible()
  expect(await frame()).toEqual(docs)
})

test('a link to a heading of the docs lands with the heading in view @phone', async ({
  page,
}) => {
  for (const id of ['send-a-request', 'next-steps']) {
    await page.goto('about:blank')
    await page.goto(`/docs/getting-started#${id}`)
    await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 })
  }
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

test('entering documentation from a scrolled public page starts at the article and keeps the footer below the viewport @phone', async ({
  page,
}) => {
  await page.goto('/legal/terms')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Terms of Service',
  )
  const link = page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Docs', exact: true })
  await link.scrollIntoViewIfNeeded()
  await link.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Introduction',
  )
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(page.getByRole('contentinfo')).not.toBeInViewport()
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
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible()
  await expect(
    docsPages(page).getByRole('link', { name: 'Getting Started', exact: true }),
  ).toBeVisible()
})
