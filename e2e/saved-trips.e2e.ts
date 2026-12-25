import type { Page } from '@playwright/test'

import { apiTrips } from '../src/fixtures/travel/api-example'

import { appOrigin, expect, test } from './authenticated-app.fixture'
import { apiOrigin, corsHeaders, expectNoDocumentOverflow } from './helpers'
import { mockTrips } from './trips-api'

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const [first, second] = apiTrips()
const named = () => [{ ...first!, name: 'Climbing with Sam' }, second!]

test('a trip is removed and put back with the keyboard alone, a minute later @phone', async ({
  page,
}) => {
  await page.clock.install()
  await mockTrips(page, named())
  await page.goto('/app/trips')
  const rows = page.locator('.ta-trips > li')
  await expect(page.getByText('2 of 100')).toBeVisible()
  await page.getByRole('button', { name: 'Remove: Climbing with Sam' }).focus()
  await page.keyboard.press('Enter')
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeFocused()
  await expect(undo).toHaveAccessibleDescription(
    'Climbing with Sam was removed.',
  )
  await expect(rows.first()).toContainText('Climbing with Sam was removed.')
  await expect(page.getByText('1 of 100')).toBeVisible()
  await page.clock.fastForward(60_000)
  await page.keyboard.press('Enter')
  await expect(
    rows.first().getByRole('link', { name: 'Climbing with Sam' }),
  ).toBeFocused()
  await expect(page.getByText('2 of 100')).toBeVisible()
  await expectNoDocumentOverflow(page)
})

test('undo that comes too late says so, and any other failure can be tried again', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404, 409, 500)
  await mockTrips(page, named())
  const statuses = {
    internal_error: 500,
    trip_limit_reached: 409,
    trip_not_found: 404,
  }
  let code: keyof typeof statuses = 'internal_error'
  await page.route(`${apiOrigin}/v1/trips/*/restore`, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    const status = statuses[code]
    return route.fulfill({
      status,
      headers: corsHeaders(appOrigin),
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'about:blank', title: code, status, code }),
    })
  })
  await page.goto('/app/trips')
  await page.getByRole('button', { name: 'Remove: Climbing with Sam' }).click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await undo.click()
  await expect(page.getByText('The trip was not put back.')).toBeVisible()
  await expect(undo).toBeFocused()
  code = 'trip_limit_reached'
  await undo.click()
  await expect(page.getByText(/^You have 100 saved trips/)).toBeVisible()
  await expect(undo).toBeFocused()
  code = 'trip_not_found'
  await undo.click()
  await expect(page.getByText('It can no longer be put back.')).toBeFocused()
  await expect(undo).toHaveCount(0)
})

test('a slow removal does not take the focus from what was begun meanwhile', async ({
  page,
}) => {
  await mockTrips(page, named())
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(`${apiOrigin}/v1/trips/*`, async (route) => {
    if (route.request().method() === 'DELETE') await held
    await route.fallback()
  })
  await page.goto('/app/trips')
  await page.getByRole('button', { name: 'Remove: Climbing with Sam' }).click()
  await page.getByRole('button', { name: /^Rename: Old temples/ }).click()
  release()
  await expect(page.getByText('Climbing with Sam was removed.')).toBeVisible()
  await expect(page.getByLabel('Name of this trip')).toBeFocused()
})

test('Undo gets the focus in a browser that does not focus pressed buttons', async ({
  page,
}) => {
  await mockTrips(page, named())
  await page.goto('/app/trips')
  const remove = page.getByRole('button', { name: 'Remove: Climbing with Sam' })
  // as in Safari, where the focus stays with the page itself
  await remove.evaluate((button) =>
    button.addEventListener('mousedown', (event) => event.preventDefault()),
  )
  await page.locator('#content').focus()
  await remove.click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
})

test('a slow rename does not take the focus from who has moved on', async ({
  page,
}) => {
  await mockTrips(page, named())
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(`${apiOrigin}/v1/trips/*`, async (route) => {
    if (route.request().method() === 'PATCH') await held
    await route.fallback()
  })
  await page.goto('/app/trips')
  await page.getByRole('button', { name: 'Rename: Climbing with Sam' }).click()
  await page.getByLabel('Name of this trip').fill('Climbing')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Saving' })).toBeVisible()
  await page.locator('#content').focus()
  release()
  await expect(
    page.getByRole('button', { name: 'Rename: Climbing', exact: true }),
  ).toBeVisible()
  await expect(page.locator('#content')).toBeFocused()
})

test('the last trip leaves its undo, not the page for no trips', async ({
  page,
}) => {
  await mockTrips(page, named().slice(0, 1))
  await page.goto('/app/trips')
  await page.getByRole('button', { name: /^Remove/ }).click()
  await expect(page.getByText('Climbing with Sam was removed.')).toBeVisible()
  await expect(page.getByText('You have no saved trips.')).toHaveCount(0)
})

test('a trip has its own name, and is renamed and removed on its page @phone', async ({
  page,
}) => {
  const calls = await mockTrips(page, named())
  await page.goto(`/app/trips/${first!.id}`)
  await expect(h1(page)).toHaveText('Climbing with Sam')
  await expect(page).toHaveTitle('Climbing with Sam | TravelAmulet')
  await expect(page.getByRole('main')).toContainText(first!.question)

  // without a name, the question is its title
  await page.getByRole('button', { name: /^Rename/ }).click()
  await page.getByLabel('Name of this trip').fill('')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /^Rename/ })).toBeFocused()
  await expect(h1(page)).toHaveText(first!.question)
  await expect(page).toHaveTitle(`${first!.question} | TravelAmulet`)
  await expectNoDocumentOverflow(page)

  await page.getByRole('button', { name: /^Remove/ }).focus()
  await page.keyboard.press('Enter')
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(h1(page)).toHaveText(first!.question)
  await expect(h1(page)).toBeFocused()
  expect(calls.filter((call) => call.startsWith('DELETE'))).toHaveLength(1)
})

test('a trip has a link to copy only while the answer is kept', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404)
  await mockTrips(page)
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/v1/answers/')) asked.push(request.url())
  })
  // the sample answers were given on 23 December 2026
  await page.clock.setFixedTime('2026-12-24T12:00:00Z')
  await page.goto(`/app/trips/${first!.id}`)
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible()

  await page.clock.setFixedTime('2027-01-24T12:00:00Z')
  asked.length = 0
  await page.reload()
  await expect(page.getByRole('button', { name: /^Rename/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy link' })).toHaveCount(0)
  expect(asked).toEqual([])
})
