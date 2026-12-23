import type { Page } from '@playwright/test'

import { test, expect, appOrigin, apiKeys } from './authenticated-app.fixture'
import {
  apiOrigin,
  bounds,
  choose,
  corsHeaders,
  expectNoDocumentOverflow,
  isPhone,
  openPage,
  typeWhen,
  whenValue,
} from './helpers'

const headers = corsHeaders(appOrigin)

test('deletes the account only after the typed word and a full hold', async ({
  page,
}) => {
  const bodies: unknown[] = []
  await page.route(`${apiOrigin}/v1/account`, async (route) => {
    expect(route.request().headers()['x-csrf-token']).toBe('playwright-csrf')
    bodies.push(route.request().postDataJSON())
    await route.fulfill({ headers, status: 204 })
  })
  await openPage(page, '/app/settings')
  await page.getByRole('button', { name: 'Delete account' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete account' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Hold to delete')).toBeVisible()
  const action = dialog.getByRole('button', { name: 'Yes, delete my account' })
  await expect(action).toBeDisabled()
  const typed = dialog.getByPlaceholder('DELETE')
  await typed.fill('delete')
  await expect(action).toBeDisabled()
  await typed.fill('DELETE')
  await expect(action).toBeEnabled()

  // a click alone does nothing; letting go early cancels
  await action.click()
  const box = await bounds(action)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(400)
  await page.mouse.up()
  await page.waitForTimeout(900)
  expect(bodies).toEqual([])

  await page.mouse.down()
  await expect(action).toHaveClass(/holding/)
  await expect.poll(() => bodies.length, { timeout: 3000 }).toBe(1)
  await page.mouse.up()
  expect(bodies[0]).toEqual({ delete_confirmation: 'DELETE' })
  await expect(page).toHaveURL(`${appOrigin}/`)
})

test('uses a keyboard-driven select and applies the availability filter', async ({
  page,
}) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  // two keys need no tools until the ones no longer active are asked for
  const select = page.getByRole('combobox', { name: 'Credential availability' })
  await expect(select).toHaveCount(0)
  await page.getByRole('button', { name: 'Show revoked and expired' }).click()
  await expect(select).toHaveText('All availability')
  await choose(page, select, 'Active')
  await expect(select).toHaveText('Active')
  await expect(page.locator('select[hidden]').first()).toBeAttached()
  await select.click()
  const list = page.locator(
    `[id="${await select.getAttribute('aria-controls')}"]`,
  )
  await expect(
    list.getByRole('option', { name: 'Active', exact: true }),
  ).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(select).toBeFocused()
  await select.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(select).toHaveText('Not active yet')
  await expect(page).toHaveURL(/availability=not_yet_valid/)
  await expect(
    page.getByText('Nightly sync worker', { exact: true }),
  ).toHaveCount(0)
  await choose(page, select, 'All availability')
  await expect(page).toHaveURL(/availability=all/)
  await expect(
    page.getByText('Nightly sync worker', { exact: true }),
  ).toBeVisible()
})

test('picks and types a credential date using the shared temporal field @phone', async ({
  page,
}) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  await page.getByRole('button', { name: 'Create API key' }).click()
  const dialog = page.getByRole('dialog', { name: 'Create API key' })
  await dialog.getByRole('button', { name: 'More options' }).click()
  const field = dialog.getByRole('combobox', { name: 'Valid from' })
  await typeWhen(field, 'dec 12 2027 4pm')
  await expect(whenValue(field)).toHaveValue('2027-12-12T16:00')
  await field.locator('..').getByRole('button', { name: 'Open' }).click()
  const picker = page.locator(
    `[id="${await field.getAttribute('aria-controls')}"]`,
  )
  await expect(
    picker.getByRole('gridcell', { name: 'December 12, 2027' }),
  ).toHaveAttribute('aria-selected', 'true')
  await picker.getByRole('gridcell', { name: 'December 14, 2027' }).click()
  await expect(picker).toBeVisible()
  await picker.getByRole('button', { name: 'Done' }).click()
  await expect(picker).toBeHidden()
  await expect(whenValue(field)).toHaveValue('2027-12-14T16:00')
  await expect(whenValue(field)).toBeHidden()
  await typeWhen(field, 'not a date')
  await expect(whenValue(field)).toHaveValue('2027-12-14T16:00')
  await expectNoDocumentOverflow(page)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
})

test('asks before revoking a credential and confirms the completed action with a toast', async ({
  page,
}) => {
  let revoked = false
  let calls = 0
  let release: () => void = () => {}
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/\/v1\/account\/api-keys(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      headers,
      json: {
        items: revoked ? [apiKeys[1]] : apiKeys,
        limit: 25,
        total_count: revoked ? 1 : 2,
        page_start: 0,
      },
    })
  })
  await page.route(
    `${apiOrigin}/v1/account/api-keys/api-key-worker`,
    async (route) => {
      calls++
      expect(route.request().headers()['x-csrf-token']).toBe('playwright-csrf')
      await pending
      revoked = true
      await route.fulfill({
        headers,
        json: {
          api_key: {
            ...apiKeys[0],
            status: 'revoked',
            availability: 'revoked',
          },
        },
      })
    },
  )
  await openPage(page, '/app/settings?tab=api-credentials')
  await page
    .getByRole('button', { name: 'Actions for Nightly sync worker' })
    .click()
  await page.getByRole('menuitem', { name: 'Revoke' }).click()
  const dialog = page.getByRole('alertdialog', {
    name: 'Revoke “Nightly sync worker”?',
  })
  await expect(dialog).toBeVisible()
  expect(calls).toBe(0)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(calls).toBe(0)
  await page
    .getByRole('button', { name: 'Actions for Nightly sync worker' })
    .click()
  await page.getByRole('menuitem', { name: 'Revoke' }).click()
  await dialog.getByRole('button', { name: 'Revoke key' }).click()
  await expect.poll(() => calls).toBe(1)
  await expect(
    dialog.getByRole('button', { name: 'Revoking...' }),
  ).toBeDisabled()
  release()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('API key revoked', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Nightly sync worker', { exact: true }),
  ).toHaveCount(0)
  expect(calls).toBe(1)
})

test.describe('documentation', () => {
  test('follows the reader in On this page and copies a code block', async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      const state = window as unknown as { copied: string[] }
      state.copied = []
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            state.copied.push(text)
          },
        },
      })
    })
    await page.goto('/docs/getting-started')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Getting Started' }),
    ).toBeVisible()
    const copy = page.getByRole('button', { name: 'Copy code' })
    await copy.click()
    await expect(copy).toHaveText('Copied')
    expect(
      await page.evaluate(
        () => (window as unknown as { copied: string[] }).copied,
      ),
    ).toEqual([
      'curl -X POST https://api.example.com/v1/goals \\\n  -H "Authorization: Bearer $EXAMPLE_API_KEY"',
    ])
    await expect(copy).toHaveText('Copy', { timeout: 3000 })

    if (isPhone(testInfo)) return
    const toc = page.getByRole('navigation', { name: 'Table of contents' })
    await expect(toc.getByText('On this page')).toBeVisible()
    const current = toc.locator('a[aria-current="location"]')
    await expect(current).toHaveText('Create a key')
    await toc.getByRole('link', { name: 'Next steps' }).click()
    await expect(page).toHaveURL(/#next-steps$/)
    await expect(current).toHaveText('Next steps')
    await expect(page.locator('#next-steps')).toBeInViewport()
    await scrollYourself(page, 'top')
    await expect(current).toHaveText('Create a key')
  })
})

/** A person scrolling: a wheel turn, then the page at the top or the end at once (no animated wheel scroll left running). */
async function scrollYourself(page: Page, to: 'top' | 'end') {
  await page.evaluate((to) => {
    window.dispatchEvent(
      new WheelEvent('wheel', { deltaY: to === 'end' ? 100 : -100 }),
    )
    const pane = document.querySelector<HTMLElement>(
      '.app-viewport > .app > .main, .docs-pane',
    )
    const scroller = pane ?? document.documentElement
    scroller.scrollTo({
      top: to === 'end' ? scroller.scrollHeight : 0,
      behavior: 'instant',
    })
  }, to)
}

test('reads docs and legal pages without sideways scrolling @phone', async ({
  page,
}, testInfo) => {
  for (const [path, title] of [
    ['/docs/introduction', 'Introduction'],
    ['/docs/getting-started', 'Getting Started'],
    ['/legal/terms', 'Terms of Service'],
    ['/legal/privacy', 'Privacy Policy'],
    ['/legal/cookies', 'Cookie Policy'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      new RegExp(title, 'i'),
    )
    await expectNoDocumentOverflow(page, path)
    await page.waitForLoadState('networkidle')
  }
  await page.goto('/docs/introduction')
  if (isPhone(testInfo)) {
    await page
      .getByRole('button', { name: 'Browse documentation pages' })
      .click()
    const drawer = page.getByRole('dialog', {
      name: 'Documentation navigation',
    })
    await expect(drawer).toBeVisible()
    await drawer
      .getByRole('link', { name: 'Getting Started', exact: true })
      .click()
    await expect(drawer).toBeHidden()
  } else {
    await page
      .getByRole('link', { name: 'Getting Started', exact: true })
      .first()
      .click()
  }
  await expect(page).toHaveURL(/\/docs\/getting-started$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Getting Started' }),
  ).toBeVisible()
})

test('resizes a list column from the keyboard and puts it back, keeping nothing in storage', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Desktop table')
  await openPage(page, '/app/goals')
  const header = page.getByRole('columnheader', { name: /^Progress/ })
  const handle = page.getByRole('separator', { name: 'Resize Progress' })
  const start = Math.round((await bounds(header)).width)
  await handle.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect
    .poll(async () => Math.round((await bounds(header)).width))
    .toBe(start + 32)
  // every row follows the header
  const cell = page.locator('tbody tr').first().getByRole('cell').nth(1)
  expect(Math.round((await bounds(cell)).width)).toBe(start + 32)
  await page.keyboard.press('ArrowLeft')
  await expect
    .poll(async () => Math.round((await bounds(header)).width))
    .toBe(start + 16)

  // remembered for the session, in memory
  await page
    .getByRole('complementary', { name: 'Sidebar' })
    .getByRole('link', { name: 'Dashboard', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Dashboard' }),
  ).toBeVisible()
  await page.goBack()
  await expect
    .poll(async () => Math.round((await bounds(header)).width))
    .toBe(start + 16)

  // double-click puts it back
  await handle.dblclick()
  await expect
    .poll(async () => Math.round((await bounds(header)).width))
    .toBe(start)
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0])
})
