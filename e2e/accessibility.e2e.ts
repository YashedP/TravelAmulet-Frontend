import AxeBuilder from '@axe-core/playwright'

import {
  appOrigin,
  expect,
  guestSession,
  test,
} from './authenticated-app.fixture'
import { apiOrigin, corsHeaders, isPhone } from './helpers'

const ask = (q: string) => `/answer?${new URLSearchParams({ q })}`

const pages = {
  home: '/',
  'search only': ask('live search'),
  'search only with climate': ask('daily limit'),
  'written answer': '/answer?id=ans_climbing',
  'being written': ask('still writing'),
  'nothing found': ask('nothing found'),
  place: '/place/hampi?answer=ans_climbing&month=2',
  changes: '/changes',
  'how it works': '/how-it-works',
  credits: '/credits',
  policy: '/legal/privacy',
  'sign-in': '/auth',
}

for (const [name, path] of Object.entries(pages))
  test(`axe finds nothing wrong: ${name} @phone`, async ({ page }) => {
    await page.route(`${apiOrigin}/v1/session`, (route) =>
      route.fulfill({ headers: corsHeaders(appOrigin), json: guestSession }),
    )
    // a page that is still fading in has pale text
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Reading the travel guide')).toHaveCount(0)
    if (name === 'written answer')
      await page.locator('.ta-lead a').first().press('Enter')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(
      violations.map(({ id, nodes }) => ({
        id,
        where: nodes.slice(0, 3).map(({ target }) => target.join(' ')),
      })),
    ).toEqual([])
  })

const written = '/answer?id=ans_climbing'

test('no focused link hides under the bar when tabbing backwards @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'only a narrow window has the bar')
  for (const [path, bar, last] of [
    [written, '.ta-bar', '.ta-table a:visible'],
    [ask('model away'), '.ta-matches-head', '.ta-matches a:visible'],
  ] as const) {
    await page.goto(path)
    await page.locator(last).last().focus()
    let looked = 0
    for (let step = 0; step < 24; step++) {
      await page.keyboard.press('Shift+Tab')
      const [top, edge, stuck] = await page.evaluate((bar) => {
        const box = document.querySelector(bar)!
        const focused = document.activeElement!
        const edge = box.getBoundingClientRect()
        return [
          focused.getBoundingClientRect().top,
          edge.bottom,
          edge.top <= 0 && !box.contains(focused),
        ] as const
      }, bar)
      if (!stuck) continue
      looked++
      expect(top, `${path}, ${step} steps back`).toBeGreaterThanOrEqual(edge)
    }
    expect(looked, path).toBeGreaterThan(5)
  }
})

test('asking moves the focus to the question, and one status tells the rest', async ({
  page,
  allowResponseStatuses,
}) => {
  // the sample API keeps no search results, so a reload asks again
  allowResponseStatuses(404)
  const h1 = page.getByRole('heading', { level: 1 })
  const status = page.locator('p[role="status"]')
  await page.goto('/')
  await page.getByLabel('Where do you want to go?').fill('model away')
  await page.keyboard.press('Enter')
  await expect(h1).toHaveText('model away')
  const first = await status.elementHandle()
  await expect(status).toHaveText('Found 5 places.')
  expect(await first!.evaluate((node) => node.isConnected)).toBe(true)
  await expect(h1).toBeFocused()
  // reading on starts below the question
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('link', { name: 'Ask another question' }),
  ).toBeFocused()

  await page.reload()
  await expect(page.locator('.ta-matches > li')).toHaveCount(5)
  await expect(h1).not.toBeFocused()

  // an example is a question too
  await page.goto('/')
  await page.getByRole('link', { name: 'Learning to surf' }).click()
  await expect(status).toContainText('The answer is ready')
  await expect(h1).toBeFocused()
  await page.getByRole('link', { name: 'TravelAmulet' }).click()
  await expect(page.locator('.ta-home')).toBeVisible()
  await page.goBack()
  await expect(status).toContainText('The answer is ready')
  await expect(h1).not.toBeFocused()
})

test('the visitor’s own colours keep the edges', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/')
  const edge = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => getComputedStyle(element).borderTopStyle)
  for (const selector of ['.ta-ask', '.ta-button', '.ta-frame'])
    expect(await edge(selector), selector).toBe('solid')
  await page.goto(written)
  await expect(page.locator('.ta-claim').first()).toHaveCSS(
    'text-decoration-line',
    'underline',
  )
})
