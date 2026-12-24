import AxeBuilder from '@axe-core/playwright'

import {
  appOrigin,
  expect,
  guestSession,
  test,
} from './authenticated-app.fixture'
import { apiOrigin, corsHeaders } from './helpers'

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
