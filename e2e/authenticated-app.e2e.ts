import type { Locator } from '@playwright/test'

import {
  apiKeys,
  authenticatedSession,
  appOrigin,
  expect,
  test,
} from './authenticated-app.fixture'
import {
  apiOrigin,
  bounds,
  captureSurface,
  choose,
  corsHeaders,
  expectNoDocumentOverflow,
  expectNoHorizontalOverflow,
  horizontalPosition,
  isPhone,
  openPage,
  typeWhen,
  whenValue,
} from './helpers'

const headers = corsHeaders(appOrigin)

test('renders dashboard and goals from API mocks @phone', async ({
  page,
}, testInfo) => {
  await openPage(page, '/app/dashboard')
  await expect(page.getByText('Practice jazz standards')).toBeVisible()
  const dashboardX = await horizontalPosition(
    page.getByRole('heading', { level: 1, name: 'Dashboard' }),
  )
  await captureSurface(page, testInfo, 'dashboard')
  await openPage(page, '/app/goals')
  await expect(page.getByText('Sketch neighborhood architecture')).toBeVisible()
  expect(
    await horizontalPosition(
      page.getByRole('heading', { level: 1, name: 'Law of 100' }),
    ),
  ).toBe(dashboardX)
  await expectNoDocumentOverflow(page)
  await captureSurface(page, testInfo, 'goals')
})

test('retains consistent page bounds across related authenticated surfaces', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2200, height: 1000 })
  const dataBounds = []
  for (const path of ['/app/dashboard', '/app/goals']) {
    await openPage(page, path)
    dataBounds.push(
      await horizontalBounds(page.locator('[data-app-page-width="data"]')),
    )
  }
  expect(dataBounds[1]).toEqual(dataBounds[0])
  await openPage(page, '/app/goals/goal-one')
  const goal = await horizontalBounds(page.locator('[data-app-page-width]'))
  expect(goal.width).toBeLessThan(dataBounds[0].width)
  await openPage(page, '/app/billing')
  expect(await horizontalBounds(page.locator('[data-app-page-width]'))).toEqual(
    goal,
  )
  // a list and one section of short lines: narrower still
  await openPage(page, '/app/settings')
  const settings = await horizontalBounds(page.locator('[data-app-page-width]'))
  expect(settings.width).toBeLessThan(goal.width)
  await expectNoDocumentOverflow(page)
})

test('keeps settings sections on stable boundaries @phone', async ({
  page,
}, testInfo) => {
  await openPage(page, '/app/settings')
  const block = page.locator('.sblock, .srow').first()
  const stableContent = await horizontalBounds(block)
  for (const [label, id] of [
    ['Sessions', 'sessions'],
    ['API keys', 'api'],
    ['Account', 'methods'],
  ]) {
    if (isPhone(testInfo))
      await choose(
        page,
        page.getByRole('combobox', { name: 'Settings section' }),
        label,
      )
    else
      await page
        .getByRole('navigation', { name: 'Settings sections' })
        .getByRole('link', { name: label, exact: true })
        .click()
    await expect(page.locator(`#${id}`)).toBeVisible()
    expect(await horizontalBounds(page.locator(`#${id}`))).toEqual(
      stableContent,
    )
    await expectNoDocumentOverflow(page)
  }
  await captureSurface(page, testInfo, 'settings-sections')
})

test('keeps API credential dates contained and recognizable @phone', async ({
  page,
}) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  await page.getByRole('button', { name: 'Create API key' }).click()

  const dialog = page.getByRole('dialog', { name: 'Create API key' })
  await dialog.getByRole('button', { name: 'More options' }).click()
  const validFrom = dialog.getByRole('combobox', { name: 'Valid from' })
  const expires = dialog.getByRole('combobox', { name: 'Expires' })
  await expect(dialog).toBeVisible()
  await expect(whenValue(validFrom)).toHaveAttribute('type', 'datetime-local')
  await expect(whenValue(expires)).toHaveAttribute('type', 'datetime-local')

  await typeWhen(validFrom, 'jul 26 2026 8:30am')
  await typeWhen(expires, 'aug 26 2026 8:30am')
  await expect(whenValue(validFrom)).toHaveValue('2026-07-26T08:30')
  await expect(whenValue(expires)).toHaveValue('2026-08-26T08:30')
  // written out in full once the field is left
  await expect(validFrom).toHaveValue(/Jul 26, 2026/)

  const dialogBounds = await bounds(dialog)
  for (const input of [validFrom, expires]) {
    const controlBounds = await bounds(input.locator('..'))
    expect(controlBounds.x).toBeGreaterThanOrEqual(dialogBounds.x)
    expect(controlBounds.x + controlBounds.width).toBeLessThanOrEqual(
      dialogBounds.x + dialogBounds.width,
    )
  }
  await expectNoDocumentOverflow(page)
})

test('renders scalable API credential controls and row actions @phone', async ({
  page,
}) => {
  const keys = manyKeys()
  await page.route(/\/v1\/account\/api-keys(?:\?.*)?$/, (route) => {
    const search = new URL(route.request().url()).searchParams.get('search')
    const items = keys.filter(({ name }) =>
      name.toLowerCase().includes(search ?? ''),
    )
    return route.fulfill({
      headers,
      json: { items, limit: 25, total_count: items.length, page_start: 0 },
    })
  })
  await openPage(page, '/app/settings?tab=api-credentials')
  const api = page.locator('#api')
  const settingsHeading = page.getByRole('heading', {
    level: 1,
    name: 'Settings',
  })
  // measure once the credentials have loaded: the loading state's title is
  // replaced by the page's own
  await expect(api.getByText('Nightly sync worker')).toBeVisible()
  const stableSettingsX = await horizontalPosition(settingsHeading)
  // a phone draws a row as a block, which Safari no longer calls a row
  const firstCredentialRow = api
    .locator('tbody tr')
    .filter({ hasText: 'Nightly sync worker' })
  // the key prefix sits beneath the credential name, in the same cell
  const credentialPrefix = firstCredentialRow.locator('code')
  await expect(
    firstCredentialRow.getByText('Nightly sync worker'),
  ).toBeVisible()
  await expect(credentialPrefix).toBeVisible()
  await expect(api.getByText('12 active keys')).toBeVisible()

  await api.getByRole('textbox', { name: 'Search API keys' }).fill('reporting')
  await expect(page).toHaveURL(/q=reporting/)
  await expect(api.getByText('Reporting integration')).toBeVisible()
  await expect(api.getByText('Nightly sync worker')).toHaveCount(0)

  await api.getByRole('textbox', { name: 'Search API keys' }).fill('')
  await expect(page).not.toHaveURL(/q=/)
  await choose(
    page,
    api.getByRole('combobox', { name: 'Sort API keys' }),
    'Sort by name',
  )
  await expect(page).toHaveURL(/sort=name/)
  await expect(page).toHaveURL(/direction=asc/)
  await api.getByRole('button', { name: /switch to descending/ }).click()
  await expect(page).not.toHaveURL(/direction=/)

  await api
    .getByRole('button', { name: 'Actions for Nightly sync worker' })
    .click()
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Revoke' })).toBeVisible()
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked')
  expect(await horizontalPosition(settingsHeading)).toBe(stableSettingsX)
  await expectNoDocumentOverflow(page)
})

test('keeps settings fixed when recent authentication opens', async ({
  page,
}, testInfo) => {
  test.skip(isPhone(testInfo), 'Desktop window')
  await page.setViewportSize({ width: 1440, height: 700 })
  await page.route(`${apiOrigin}/v1/session`, async (route) => {
    await route.fulfill({
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({
        ...authenticatedSession,
        recent_auth: { verified: false, expires_at: '2026-07-25T19:00:00Z' },
      }),
    })
  })
  await openPage(page, '/app/settings?tab=api-credentials')

  // The dialog hides the page from assistive technology, so measure the title itself.
  const heading = page.locator('h1', { hasText: 'Settings' })
  const confirm = page
    .locator('#api')
    .getByRole('button', { name: 'Confirm identity' })
  // measure once the section has loaded, not the loading state's title
  await expect(confirm).toBeVisible()
  const headingX = await horizontalPosition(heading)
  await confirm.click()

  await expect(
    page.getByRole('dialog', { name: 'Confirm it is you' }),
  ).toBeVisible()
  expect(await horizontalPosition(heading)).toBe(headingX)
  await expectNoDocumentOverflow(page)
})

/** Enough credentials for the list to offer its search, filter and order. */
const manyKeys = () => [
  ...apiKeys,
  ...Array.from({ length: 10 }, (_, i) => ({
    ...apiKeys[0],
    id: `api-key-${i}`,
    name: `Worker ${i}`,
  })),
]

async function horizontalBounds(locator: Locator) {
  const box = await bounds(locator)
  return { x: Math.round(box.x), width: Math.round(box.width) }
}

test('contains credential columns and row actions at desktop widths', async ({
  page,
}) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  const api = page.locator('#api')
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expectNoHorizontalOverflow(
      api.getByRole('table').locator('..'),
      `API credential table at ${width}px`,
    )
    await expectNoHorizontalOverflow(
      api.getByText('Reporting integration', { exact: true }),
      'API credential name',
    )
    await expectNoHorizontalOverflow(
      api.getByRole('row', { name: /Nightly sync worker/ }).locator('code'),
      'API credential prefix',
    )
  }
})
