import AxeBuilder from '@axe-core/playwright'

import type { ApiAnswer } from '../src/lib/api/travel-types'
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

const ask = (q: string) => `/answer?${new URLSearchParams({ q })}`

const pages = {
  home: '/',
  'search only': ask('live search'),
  'search only with climate': ask('daily limit'),
  'written answer': '/answer?id=ans_climbing',
  'being written': ask('still writing'),
  'being checked': ask('found and waiting'),
  'nothing found': ask('nothing found'),
  place: '/place/hampi?answer=ans_climbing&month=2',
  changes: '/changes',
  'how it works': '/how-it-works',
  credits: '/credits',
  policy: '/legal/privacy',
  docs: '/docs/getting-started',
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
    await expect(page.getByText('Searching the travel guide')).toHaveCount(0)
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
}) => {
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
    page.getByRole('button', { name: 'Change question' }),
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
  const said = page.locator('.ta-said').first()
  await expect(said).toHaveCSS('text-decoration-line', 'underline')
  // the opened one is marked with a colour of the visitor's
  const colour = () =>
    said.evaluate((element) => getComputedStyle(element).backgroundColor)
  const resting = await colour()
  await said.click()
  await expect.poll(colour).not.toBe(resting)
})

test('the answer table means the same at both sizes, in the order it is seen', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(written)
    const table = page.getByRole('table', {
      name: 'Places against what you asked for',
    })
    const row = table.getByRole('row').filter({ hasText: 'Ton Sai' })
    await expect(row.getByRole('rowheader')).toHaveCount(1)
    const headers = table.getByRole('columnheader')
    const cells = row.getByRole('cell')
    // one header for the place, and one for each cell that is shown
    await expect(headers).toHaveCount((await cells.count()) + 1)
    const seen = await cells.evaluateAll((all) =>
      all.map((cell) => {
        const { left, top } = cell.getBoundingClientRect()
        return top * 10_000 + left
      }),
    )
    expect(seen).toEqual(seen.toSorted((a, b) => a - b))
    if (width === 390) {
      await expect(headers).toHaveText([
        'Place',
        'Daytime high, °F',
        'Good climbing',
      ])
      await expect(cells.nth(1)).toHaveAccessibleName(/^Good climbing: As many/)
      await page.getByRole('button', { name: 'Cost', exact: true }).click()
      await expect(headers.last()).toHaveText('Cost')
      await expect(cells.nth(1)).toHaveAccessibleName(/^Cost: Rooms can be/)
    }
  }
})

test('a very long name and section stay in their cell', async ({ page }) => {
  await page.route(`${apiOrigin}/v1/answers/ans_climbing`, async (route) => {
    const response = await route.fetch()
    const answer = (await response.json()) as ApiAnswer
    const { place } = answer.places[0]!
    place.name = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch'
    for (const claim of answer.claims)
      if (claim.place_id === place.id)
        answer.passages[claim.cite.passage_id]!.section =
          'Donaudampfschifffahrtselektrizitaetenhauptwerk'
    await route.fulfill({ response, json: answer })
  })
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(written)
    const long = page.locator('.ta-row').first().locator('h2, .ta-chip:visible')
    await expect(long.first()).toContainText('Llanfair')
    for (const outside of await long.evaluateAll((parts) =>
      parts.map((part) => {
        const cell = part.closest('th, td')!.getBoundingClientRect()
        const words = document.createRange()
        words.selectNodeContents(part)
        return words.getBoundingClientRect().right - cell.right
      }),
    ))
      expect(outside, `at ${width}`).toBeLessThanOrEqual(0)
    await expectNoDocumentOverflow(page)
  }
})

test('a larger default font enlarges the text and pushes nothing past the edge @phone', async ({
  page,
}) => {
  for (const path of [
    pages.home,
    pages['search only'],
    pages['written answer'],
    pages.place,
    pages['how it works'],
  ]) {
    await page.goto(path)
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toBeVisible()
    await expect(page.getByText('Searching the travel guide')).toHaveCount(0)
    const size = () =>
      heading.evaluate((element) =>
        parseFloat(getComputedStyle(element).fontSize),
      )
    const before = await size()
    // what a browser set to 32 px instead of 16 does
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    expect(await size(), path).toBeCloseTo(before * 2, 1)
    await expectNoDocumentOverflow(page, path)
  }
})

test('every control is easy to hit with a thumb @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'a mouse needs less')
  for (const path of [...Object.values(pages), '/app/settings']) {
    if (path === '/auth' || path === '/legal/privacy') continue
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Searching the travel guide')).toHaveCount(0)
    const small = await page
      .locator('.ta')
      .locator('a, button, textarea, summary')
      .evaluateAll((controls) =>
        controls
          .filter((control) => {
            const box = control.getBoundingClientRect()
            const own = control.textContent?.trim().length ?? 0
            const around =
              control.parentElement?.textContent?.trim().length ?? 0
            // WCAG 2.5.8 leaves out a link inside a sentence
            const inSentence =
              getComputedStyle(control).display === 'inline' && around > own + 2
            return (
              box.height > 1 &&
              box.height < 43.5 &&
              !inSentence &&
              !control.matches('.ta-skip, [role="combobox"]')
            )
          })
          .map((control) => control.textContent),
      )
    expect(small, path).toEqual([])
  }
})
