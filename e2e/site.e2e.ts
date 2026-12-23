import {
  appOrigin,
  expect,
  guestSession,
  test,
} from './authenticated-app.fixture'
import {
  apiOrigin,
  corsHeaders,
  expectNoDocumentOverflow,
  isPhone,
} from './helpers'

const question =
  'Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone'

const asGuest = (page: import('@playwright/test').Page) =>
  page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers: corsHeaders(appOrigin), json: guestSession }),
  )

test('a typed question is answered, and its source opens at the quoted words @phone', async ({
  page,
}, testInfo) => {
  await asGuest(page)
  await page.goto('/')
  await page.getByLabel('Where do you want to go?').fill(question)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/q=climbing&state=streaming/)
  // places and weather stand before the writing is done
  await expect(page.getByText('Reading the travel guide')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Ton Sai', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Not checked:')).toBeVisible({ timeout: 15_000 })

  const claim = page.getByRole('link', { name: /Bolts rust near the sea/ })
  await claim.click()
  const source = page.getByRole('dialog', { name: 'Ton Sai' })
  await expect(source.locator('mark')).toHaveText(
    /^Because of the proximity of the sea, the bolts tend to rust/,
  )
  await expect(
    source.getByRole('link', { name: 'Open on Wikivoyage' }),
  ).toHaveAttribute(
    'href',
    'https://en.wikivoyage.org/wiki/Ton_Sai#Rock_climbing',
  )
  if (!isPhone(testInfo)) {
    // beside the answer: another sentence turns the panel, and no claim is covered
    const panel = (await source.boundingBox())!
    for (const box of await page
      .locator('td.ta-need .ta-claim')
      .evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect().right),
      ))
      expect(box).toBeLessThanOrEqual(panel.x)
    await page.getByRole('link', { name: /Over seven hundred bolted/ }).click()
    await expect(
      page.getByRole('dialog', { name: 'Rai Leh' }).locator('mark'),
    ).toContainText('seven hundred bolted routes')
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expectNoDocumentOverflow(page)
})

test('a narrow answer compares one criterion for every place @phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/answer?q=climbing')
  const shown = page.locator('.ta-need[data-shown]:visible')
  await expect(shown).toHaveCount(5)
  await expect(page.locator('.ta-strip:visible')).toHaveCount(5)
  await expect(
    page.getByText('Over seven hundred bolted limestone'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Cost', exact: true }).click()
  await expect(shown).toHaveCount(5)
  await expect(page.getByText('Room prices typically double')).toBeVisible()
  await expect(
    page.getByText('Over seven hundred bolted limestone'),
  ).toBeHidden()
  // the question's own phrase does the same
  await page.getByRole('link', { name: 'safe to go alone' }).click()
  await expect(page.getByText('Partners are easy to find')).toBeVisible()
  // five places in under two and a half screens
  const table = (await page.locator('.ta-table').boundingBox())!
  expect(table.height).toBeLessThan(844 * 2.5)
  await expectNoDocumentOverflow(page)
})

test('search-only and the daily limit show quotes and say why @phone', async ({
  page,
}) => {
  for (const [state, words] of [
    ['search-only', 'Written answers are unavailable right now.'],
    ['limited', 'Today’s limit for written answers is reached.'],
  ]) {
    await page.goto(`/answer?q=climbing&state=${state}`)
    await expect(page.getByText(words!)).toBeVisible()
    await expect(page.getByText('Ton Sai fits best.')).toHaveCount(0)
    await expect(
      page.getByRole('link', { name: /“Ton Sai offering as many routes/ }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save trip' })).toHaveCount(0)
    await expectNoDocumentOverflow(page)
  }
})

test('loading, errors, limits and unanswerable questions each say what happened @phone', async ({
  page,
}) => {
  for (const [path, words] of [
    ['/answer?q=climbing&state=loading', 'Reading the travel guide'],
    ['/answer?q=climbing&state=error', 'The answer could not be loaded.'],
    [
      '/answer?q=climbing&state=rate-limited',
      'Too many questions in a short time.',
    ],
    [
      '/answer?ask=Surfing+in+Tokelau%3F',
      'I don’t have good information on that.',
    ],
  ]) {
    await page.goto(path!)
    await expect(page.getByText(words!)).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectNoDocumentOverflow(page, path)
  }
  await page.goto('/answer?q=climbing&state=error')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Ton Sai fits best.')).toBeVisible()
})

test('choosing a month changes the question, and the home page’s order', async ({
  page,
}) => {
  await page.goto('/answer?q=climbing')
  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'warm in March',
  )
  await page.getByRole('button', { name: 'Back to February' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'warm in February',
  )
  await page.goto('/')
  const first = page.locator('[data-place]').first()
  await expect(first).toHaveAttribute('data-place', 'hampi')
  const box = (await first.locator('.ta-strip').boundingBox())!
  await page.mouse.click(box.x + (box.width * 7.5) / 12, box.y + box.height / 2)
  await expect(
    page.getByRole('heading', { name: 'Warmest first in August' }),
  ).toBeVisible()
  await expect(first).not.toHaveAttribute('data-place', 'hampi')
})

test('a question without a month shows the whole year until one is chosen', async ({
  page,
}) => {
  await page.goto('/answer?q=aurora')
  await expect(
    page.getByText(/Days from \d+°F in \w+ to 64°F in July/),
  ).toBeVisible()
  await expect(page.locator('.ta-frame:visible')).toHaveCount(0)
  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page.locator('.ta-frame:visible')).toHaveCount(5)
  await page.getByRole('button', { name: 'Back to the whole year' }).click()
  await expect(page.locator('.ta-frame:visible')).toHaveCount(0)
})

test('countries say where their climate was read', async ({ page }) => {
  await page.goto('/answer?q=surf')
  await expect(page.getByText('July at La Libertad:')).toBeVisible()
  await expect(page.getByText('July at Santa Catalina:')).toBeVisible()
})

test('a trip is saved, opened, removed and put back @phone', async ({
  page,
}) => {
  await page.goto('/answer?q=lakes')
  await page.getByRole('button', { name: 'Save trip' }).click()
  await page.getByRole('link', { name: 'your trips' }).click()
  await expect(page).toHaveURL(/\/app\/trips$/)
  const trips = page.locator('.ta-trips > li')
  await expect(trips).toHaveCount(3)
  await trips.first().getByRole('link').click()
  await expect(
    page.getByText('This is the answer as it was that day.'),
  ).toBeVisible()
  await expect(page.getByText('Bled fits best.')).toBeVisible()
  await page.getByRole('link', { name: 'Saved trips' }).last().click()
  await trips
    .first()
    .getByRole('button', { name: /^Remove/ })
    .click()
  await expect(trips).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(trips).toHaveCount(3)
  await expectNoDocumentOverflow(page)
})

test('signed out, saving leads to sign-in and trips stay closed', async ({
  page,
}) => {
  await asGuest(page)
  await page.goto('/answer?q=lakes')
  await page.getByRole('link', { name: 'Sign in to save' }).click()
  await expect(page).toHaveURL(/\/auth$/)
  await page.goto('/app/trips')
  await expect(page).toHaveURL(/\/auth$/)
})

test('a failed session read leaves the product usable and asks once', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(503)
  let reads = 0
  await page.route(`${apiOrigin}/v1/session`, (route) => {
    reads++
    return route.fulfill({
      status: 503,
      headers: corsHeaders(appOrigin),
      json: {},
    })
  })
  await page.goto('/answer?q=climbing')
  await expect(page.getByText('Ton Sai fits best.')).toBeVisible()
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'Sign in' }),
  ).toBeVisible()
  const before = reads
  await page.goto('/app/trips')
  await expect(
    page.getByRole('heading', { name: 'Session check failed' }),
  ).toBeVisible()
  await page.waitForTimeout(500)
  expect(reads - before).toBeLessThanOrEqual(2)
})

test('a place, the changes page and a missing page stand in the same frame @phone', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404)
  await page.goto('/place/hampi')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Hampi' }),
  ).toBeVisible()
  await expect(page.locator('mark').first()).toContainText(
    'millions of boulders',
  )
  await page.goto('/changes')
  await expect(
    page.getByRole('link', { name: 'Sacheon' }).first(),
  ).toBeVisible()
  await expectNoDocumentOverflow(page)
  const response = await page.goto('/nowhere')
  expect(response?.status()).toBe(404)
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible()
  await expect(
    page.getByRole('contentinfo').getByRole('link', { name: 'CC BY-SA 4.0' }),
  ).toBeVisible()
})

test('every page fits every width', async ({ page }) => {
  test.setTimeout(120_000)
  for (const width of [320, 390, 768, 1099, 1100, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of [
      '/',
      '/answer?q=climbing',
      '/answer?q=japan',
      '/answer?q=aurora',
      '/answer?q=surf',
      '/answer?q=climbing&state=limited',
      '/place/tromso',
      '/changes',
      '/app/trips',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoDocumentOverflow(page, `${path} at ${width}`)
    }
  }
})

test('the health check answers without the API', async ({ request }) => {
  const response = await request.get('/healthz')
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ status: 'ok' })
})
