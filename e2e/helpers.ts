import type { Locator, Page, TestInfo } from '@playwright/test'

import { expect } from './authenticated-app.fixture'

export const apiOrigin = 'http://127.0.0.1:8090'

export const isPhone = (testInfo: TestInfo) =>
  /mobile|iphone/.test(testInfo.project.name)

/** Opens a page and waits for its content. */
export async function openPage(page: Page, path: string) {
  await page.goto(path)
  await settle(page)
}

/**
 * Opens a page, and waits until its controls work when it is a finished
 * answer: that can be read before the script is here, and the line about its
 * age is the browser's own.
 */
export async function openReady(page: Page, path: string) {
  await page.goto(path)
  if (path.startsWith('/answer?id='))
    await expect(page.locator('.ta-age')).not.toBeEmpty()
}

/**
 * Waits for the app page's content and its fonts. The loading
 * state has the same title, so the title alone does not say the page is
 * there: wait for the loading state to go too, or a test can measure or act
 * on it just as the page replaces it.
 */
export async function settle(page: Page) {
  const heading = page.getByRole('heading', { level: 1 }).first()
  await heading.waitFor()
  await expect(
    page.locator('main [aria-busy="true"], main [aria-label^="Loading"]'),
  ).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready.then(() => {}))
}

export async function expectNoDocumentOverflow(page: Page, name = '') {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow, `${name} horizontal overflow`).toBeLessThanOrEqual(1)
}

export async function expectNoHorizontalOverflow(
  locator: Locator,
  name: string,
) {
  const overflow = await locator.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  )
  expect(overflow, `${name} horizontal overflow`).toBeLessThanOrEqual(1)
}

/**
 * The element's box. Retries while the element is being replaced (a loading
 * state giving way to the next), when a single read finds it detached.
 */
export async function bounds(locator: Locator) {
  let box: Awaited<ReturnType<Locator['boundingBox']>> = null
  await expect
    .poll(async () => (box = await locator.boundingBox({ timeout: 1000 })))
    .not.toBeNull()
  return box!
}

export async function horizontalPosition(locator: Locator) {
  return Math.round((await bounds(locator)).x)
}

export async function captureSurface(
  page: Page,
  testInfo: TestInfo,
  name: string,
) {
  if (process.env.PLAYWRIGHT_CAPTURE !== '1') return
  await testInfo.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  })
}

/**
 * Types into one of System's date/time fields and confirms it with Enter, as
 * a person would; the hidden native input keeps the value the field wrote out.
 * (Tab is not used: in Safari it moves into the field's own window, which is
 * not leaving the field.)
 */
export async function typeWhen(field: Locator, text: string) {
  await field.click()
  await field.fill(text)
  await field.press('Enter')
}

/** The hidden native input that keeps a System field's value. */
export function whenValue(field: Locator) {
  return field.locator(
    'xpath=ancestor::span[@data-slot="temporal-input-control"][1]/following-sibling::input[1]',
  )
}

/** Chooses an option in System's own select. */
export async function choose(page: Page, select: Locator, option: string) {
  await select.click()
  const list = page.locator(
    `[id="${await select.getAttribute('aria-controls')}"]`,
  )
  await list.getByRole('option', { name: option, exact: true }).click()
  await expect(select).toContainText(option)
}

export const corsHeaders = (origin: string) => ({
  'access-control-allow-origin': origin,
  'access-control-allow-credentials': 'true',
})

/**
 * One finger on a touch screen, through the browser's own input, so the page
 * scrolls as it would for a person. The finger stays down until `release`.
 */
export async function touch(
  page: Page,
  from: { x: number; y: number },
  by: { x: number; y: number },
) {
  const input = await page.context().newCDPSession(page)
  const move = (type: 'touchStart' | 'touchMove', part: number) =>
    input.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x: from.x + by.x * part, y: from.y + by.y * part }],
    })
  await move('touchStart', 0)
  for (let step = 1; step <= 12; step++) await move('touchMove', step / 12)
  return {
    release: () =>
      input.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      }),
  }
}
