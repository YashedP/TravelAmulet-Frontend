import { randomUUID } from 'node:crypto'

import type { Page } from '@playwright/test'

import { getAnswer } from '../src/fixtures/travel'
import { apiTrip } from '../src/fixtures/travel/api-example'
import {
  appOrigin,
  authenticatedSession,
  expect,
  guestSession,
  test,
} from './authenticated-app.fixture'
import {
  apiOrigin,
  bounds,
  corsHeaders,
  expectNoDocumentOverflow,
  isPhone,
  openReady,
} from './helpers'
import { longQuestion } from './travel-api'
import { mockTrips } from './trips-api'

const question = getAnswer('climbing')!.question
/** Asks a question; e2e/travel-api.ts decides what comes back. */
const ask = (text: string) => `/answer?${new URLSearchParams({ q: text })}`
const kept = (id: string) => `/answer?id=ans_${id}`

const asGuest = (page: Page) =>
  page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers: corsHeaders(appOrigin), json: guestSession }),
  )

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })

test('a typed question is answered, and its source opens at the quoted words @phone', async ({
  page,
}, testInfo) => {
  await asGuest(page)
  await page.goto('/')
  await page.getByLabel('Where do you want to go?').fill(question)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/answer\?q=Somewhere/)
  await expect(
    page.getByRole('link', { name: 'Ton Sai', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Not checked:')).toBeVisible({ timeout: 15_000 })
  // a reload reads the finished answer instead of asking again
  await expect(page).toHaveURL(/&id=ans_climbing$/)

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

test('the home page shows one real answer, and opens it without asking @phone', async ({
  page,
}, testInfo) => {
  let asked = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  await page.goto('/')
  const real = page.getByRole('region', { name: 'A real answer' })
  if (isPhone(testInfo)) await page.setViewportSize({ width: 390, height: 844 })
  await expect(
    real.getByRole('heading', { name: 'A real answer' }),
  ).toBeInViewport({ ratio: 1 })
  await expect(real.getByText(`“${question}”`)).toBeVisible()
  await expect(real.locator('blockquote:visible')).toHaveCount(
    isPhone(testInfo) ? 1 : 3,
  )
  await expect(real.getByText(/^Asked on \w+ \d+, \d{4}$/)).toBeVisible()
  await expect(real.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  await expectNoDocumentOverflow(page)
  await real.getByRole('link', { name: 'See all 5 places' }).click()
  await expect(page).toHaveURL(/\/answer\?id=ans_climbing$/)
  await expect(h1(page)).toHaveText(question)
  expect(asked).toBe(0)
})

test('the needs stand in the order of the question, all of them in view @phone', async ({
  page,
}, testInfo) => {
  test.skip(!isPhone(testInfo), 'only a narrow window has the buttons')
  await openReady(page, kept('climbing'))
  const needs = page.locator('.ta-criteria button')
  await expect(needs).toHaveText([
    'Warm in February',
    'Good climbing',
    'Cost',
    'Going alone',
  ])
  for (const need of await needs.all())
    await expect(need).toBeInViewport({ ratio: 1 })
})

test('a narrow answer compares one criterion for every place @phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openReady(page, kept('climbing'))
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

test('without the model the guide speaks for itself @phone', async ({
  page,
}) => {
  for (const [text, words] of [
    ['model away', '5 places from the travel guide, closest match first.'],
    ['daily limit', 'Today’s limit for written answers is reached.'],
    ['visitor limit', 'You have used today’s written answers.'],
  ]) {
    await page.goto(ask(text!))
    await expect(page.getByText(words!)).toBeVisible()
    await expect(page.locator('.ta-matches > li')).not.toHaveCount(0)
    await expect(page.locator('.ta-table, mark')).toHaveCount(0)
    // the limits stand before the first place
    const limits = await bounds(page.getByText('Not checked:'))
    const list = await bounds(page.locator('.ta-matches'))
    expect(limits.y + limits.height).toBeLessThanOrEqual(list.y)
    await expect(
      page.getByText('No model has rewritten them.', { exact: false }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save trip' })).toHaveCount(0)
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Open-Meteo.com' }),
    ).toBeVisible()
    await expectNoDocumentOverflow(page, text)
  }
})

test('a real reply without any climate says so once and folds long passages @phone', async ({
  page,
}) => {
  await page.goto(ask('live search'))
  const places = page.locator('.ta-matches > li')
  await expect(places).toHaveCount(5)
  await expect(page.getByText('No weather for these places yet.')).toHaveCount(
    1,
  )
  await expect(page.getByRole('button', { name: 'Next month' })).toHaveCount(0)
  // no sentence is known here, so the passage opens without quotation marks
  await expect(page.locator('.ta-quote')).toHaveCount(0)
  const first = places.first()
  const folded = (await bounds(first)).height
  const more = first.getByRole('button', { name: /^Read the passage/ })
  await more.press('Enter')
  await expect(first.getByRole('button', { name: /^Show less/ })).toBeFocused()
  expect((await bounds(first)).height).toBeGreaterThan(folded)
  await expect(
    first.getByRole('link', { name: 'Open on Wikivoyage' }),
  ).toBeVisible()
  await expectNoDocumentOverflow(page)
})

test('a place leads with the guide’s own sentence, and its passage is one press away @phone', async ({
  page,
}) => {
  await page.goto(ask('model away'))
  const places = page.locator('.ta-matches > li')
  const first = places.first()
  const quote = first.locator('.ta-quote')
  await expect(quote).toBeInViewport()
  const words = (await quote.innerText()).slice(1, -1)
  await expect(first.locator('.ta-passage')).toHaveCount(0)
  await first
    .getByRole('button', { name: 'Read the passage about Ton Sai' })
    .click()
  await expect(first.locator('.ta-passage')).toContainText(words)
  await first
    .getByRole('button', { name: 'Show 2 more passages about Ton Sai' })
    .click()
  await expect(first.locator('.ta-passage')).toHaveCount(3)
  // the second place has no known sentence, the third only on a later passage
  await expect(places.nth(1).locator('.ta-quote')).toHaveCount(0)
  await expect(places.nth(1).locator('.ta-opening')).toBeVisible()
  await expect(places.nth(2).locator('.ta-quote')).toBeVisible()
})

test('missing weather, one place and half a search each say so @phone', async ({
  page,
}) => {
  let asked = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  await page.goto(ask('some weather'))
  await expect(page.getByText('No weather for this place yet.')).toHaveCount(2)
  await expect(page.locator('.ta-strip')).toHaveCount(3)
  await expect(page).toHaveURL(/id=ans_some/)
  expect(asked).toBe(1)
  // the finished answer is kept, and pressing asks a new one
  await page.getByRole('button', { name: 'Ask again' }).click()
  await expect.poll(() => asked).toBe(2)
  await expect(page.locator('.ta-strip')).toHaveCount(3)
  await expect(h1(page)).toBeFocused()
  await page.goto(ask('one place'))
  await expect(page.getByText('1 place from the travel guide.')).toBeVisible()
})

test('when the model fails, the written text gives way to the matches', async ({
  page,
}) => {
  await page.goto(ask('model fails'))
  await expect(
    page.getByText('No model has rewritten them.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByText('Ton Sai fits best.')).toHaveCount(0)
})

test('too little that held is said, and the places stay @phone', async ({
  page,
}) => {
  await page.goto(ask('too little held'))
  await expect(
    page.locator('.ta-found').getByText('I don’t have good information'),
  ).toBeVisible()
  await expect(
    page.getByText(/they do not clearly answer the question\./),
  ).toBeVisible()
  await expect(page.locator('.ta-matches > li')).toHaveCount(5)
  await expect(page.locator('.ta-table')).toHaveCount(0)
  await expect(page.getByText('Not checked:')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Save trip' })).toHaveCount(0)
  await expect(page.locator('p[role="status"]')).toHaveText(
    /^I don’t have good information on that\. Search found 5 places\.$/,
  )
  await expectNoDocumentOverflow(page)
})

test('places without a claim are only named below the table @phone', async ({
  page,
}) => {
  await page.goto(ask('nothing about two'))
  const others = page.getByText(
    'Also found, but no passage says that they fit:',
  )
  await expect(others).toBeVisible()
  const note = page.locator('.ta-note').filter({ has: others })
  await expect(note.getByRole('link')).toHaveCount(2)
  await expect(note.getByRole('link', { name: 'Ton Sai' })).toHaveAttribute(
    'href',
    /^\/place\/ton-sai\?/,
  )
  await expect(page.locator('.ta-group')).toHaveCount(3)
  await expect(page.locator('.ta-group h2').first()).toHaveText(/^1 /)
  await expectNoDocumentOverflow(page)
})

test('what search could not check is said', async ({ page }) => {
  await page.goto(ask('budget by search'))
  await expect(
    page.getByText(
      /^Not checked: .*the \$1,500 limit is not checked\. Safety is not checked either\.$/,
    ),
  ).toBeVisible()
})

test('places stand while the answer is still being written', async ({
  page,
}) => {
  await page.goto(ask('still writing'))
  await expect(
    page.getByRole('link', { name: 'Ton Sai', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Ton Sai fits best.')).toBeVisible()
  await expect(page.locator('td .ta-wait').first()).toBeVisible()
  await expect(page.locator('p[role="status"]')).toHaveText(
    /^Found 5 places\. Writing the answer\.$/,
  )
  // both have their place already
  await expect(page.getByRole('button', { name: 'Save trip' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeDisabled()
})

test('a place’s sentences come together, when all of them are there', async ({
  page,
}) => {
  await page.goto(ask('half written'))
  const rows = page.locator('.ta-row')
  await expect(rows.nth(0).locator('.ta-claim')).toHaveCount(6)
  await expect(rows.nth(1).getByRole('link', { name: 'Rai Leh' })).toBeVisible()
  await expect(rows.nth(1).locator('.ta-claim')).toHaveCount(0)
})

test('nothing moves while a written answer arrives @phone', async ({
  page,
}) => {
  await asGuest(page)
  await page.route(`${apiOrigin}/v1/answers`, (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-pace': '60' },
    }),
  )
  await page.addInitScript(() => {
    const seen = { shift: 0, tops: [] as number[] }
    Object.assign(window, { seen })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        seen.shift += (entry as unknown as { value: number }).value
    }).observe({ type: 'layout-shift', buffered: true })
    const look = () => {
      const table = document.querySelector('.ta-table')
      const top = table && Math.round(table.getBoundingClientRect().top)
      if (top && top !== seen.tops.at(-1)) seen.tops.push(top)
      requestAnimationFrame(look)
    }
    look()
  })
  await page.goto(ask(question))
  await expect(page.getByText('Not checked:')).toBeVisible()
  const { shift, tops } = await page.evaluate(
    () =>
      (window as unknown as { seen: { shift: number; tops: number[] } }).seen,
  )
  expect(tops).toHaveLength(1)
  expect(shift).toBeLessThan(0.02)
})

test.describe('places first, then the choice', () => {
  /** Asks, and gives the reader some time before the choice comes. */
  const start = async (page: Page, text: string) => {
    await page.route(`${apiOrigin}/v1/answers`, (route) =>
      route.continue({
        headers: { ...route.request().headers(), 'x-choosing': '1200' },
      }),
    )
    // every order the rows ever stood in
    await page.addInitScript(() => {
      const orders: string[] = []
      Object.assign(window, { orders })
      const look = () => {
        const order = [
          ...document.querySelectorAll<HTMLElement>('[data-place]'),
        ]
          .map((row) => row.dataset.place)
          .join()
        if (order && order !== orders.at(-1)) orders.push(order)
        requestAnimationFrame(look)
      }
      look()
    })
    await page.goto(ask(text))
    await expect(page.locator('[data-place]')).toHaveCount(5)
  }
  const orders = (page: Page) =>
    page.evaluate(() => (window as unknown as { orders: string[] }).orders)
  const names = (page: Page) => page.locator('[data-place] h2')
  const status = (page: Page) => page.locator('p[role="status"]')
  const button = (page: Page) =>
    page.getByRole('button', { name: 'Show in order of fit' })
  const searched = 'hampi,ton-sai,tenerife,rai-leh,waterval-boven'

  test('the places stand there without ranks, and move once to the choice @phone', async ({
    page,
  }) => {
    await start(page, 'found and ordered')
    await expect(names(page)).toHaveText([
      'Hampi',
      'Ton Sai',
      'Tenerife',
      'Rai Leh',
      'Waterval Boven',
    ])
    await expect(page.locator('.ta-quote')).not.toHaveCount(0)
    await expect(status(page)).toHaveText('Found 5 places. Checking them.')
    await expect(status(page)).toHaveText('The answer is ready, with 5 places.')
    await expect(names(page)).toHaveText([
      '1 Ton Sai',
      '2 Rai Leh',
      '3 Tenerife',
      '4 Waterval Boven',
      '5 Hampi',
    ])
    expect(await orders(page)).toHaveLength(2)
    await expect(button(page)).toHaveCount(0)
  })

  test('what was not chosen is named below, and a new place comes in', async ({
    page,
  }) => {
    await start(page, 'found and new')
    await expect(status(page)).toHaveText('The answer is ready, with 4 places.')
    await expect(names(page)).toHaveText([
      '1 Ton Sai',
      '2 Rai Leh',
      '3 Tenerife',
      '4 Waterval Boven',
    ])
    await expect(
      page.getByText(/^Also found, .*Tromsø, Hampi, Kyoto$/),
    ).toBeVisible()
    expect(await orders(page)).toHaveLength(2)
  })

  for (const [how, act] of [
    ['scrolled', (page: Page) => page.evaluate(() => scrollTo(0, 60))],
    ['pressed', (page: Page) => page.getByText('Karnataka, India').click()],
    [
      'focused',
      (page: Page) => page.getByRole('link', { name: 'Hampi' }).focus(),
    ],
  ] as const)
    test(`the rows stay for a reader who has ${how} the list @phone`, async ({
      page,
    }) => {
      await start(page, 'found and dropped')
      await act(page)
      await expect(status(page)).toHaveText(
        'The answer is ready, with 3 places.',
      )
      await expect(names(page)).toHaveText([
        'Hampi',
        '1 Ton Sai',
        'Tenerife',
        '2 Rai Leh',
        '3 Waterval Boven',
      ])
      await expect(page.getByText('No passage says that it fits.')).toHaveCount(
        2,
      )
      expect(await orders(page)).toEqual([searched])
      await button(page).click()
      await expect(names(page)).toHaveText([
        '1 Ton Sai',
        '2 Rai Leh',
        '3 Waterval Boven',
      ])
      await expect(button(page)).toHaveCount(0)
      await expect(page.getByRole('table')).toBeFocused()
      await expect(
        page.getByText(/^Also found, .*Hampi, Tenerife$/),
      ).toBeVisible()
    })

  test('the same order needs no button', async ({ page }) => {
    await start(page, 'found and kept')
    await page.getByRole('link', { name: 'Hampi' }).focus()
    await expect(status(page)).toHaveText('The answer is ready, with 5 places.')
    await expect(button(page)).toHaveCount(0)
    expect(await orders(page)).toHaveLength(1)
  })

  test('when none of them answers it, the reason comes first and they stay @phone', async ({
    page,
  }) => {
    await start(page, 'found and declined')
    const first = page.locator('[data-place]').first()
    await page.getByRole('link', { name: 'Hampi' }).focus()
    const before = (await first.boundingBox())!.y
    await expect(page.locator('.ta-found p').first()).toHaveText(
      'I don’t have good information on that. None of these passages answers the question.',
    )
    await expect(
      page.getByText('These are the closest places that search found.'),
    ).toBeVisible()
    await expect(names(page)).toHaveCount(5)
    expect(Math.abs((await first.boundingBox())!.y - before)).toBeLessThan(2)
    expect(await orders(page)).toHaveLength(1)
  })

  test('when the model fails, they stay as search results', async ({
    page,
  }) => {
    await start(page, 'found and failed')
    await expect(status(page)).toHaveText('Found 5 places.')
    await expect(page.locator('.ta-matches > li')).toHaveCount(5)
    expect(await orders(page)).toEqual([searched])
  })
})

test.describe('broken streams', () => {
  // the browser reports each broken stream itself
  test.use({ expected_http_errors: [`${apiOrigin}/v1/answers`] })

  test('a broken stream keeps its places and never asks again on its own', async ({
    page,
    allowResponseStatuses,
  }) => {
    allowResponseStatuses(404)
    let asked = 0
    page.on('request', (request) => {
      if (request.method() === 'POST') asked++
    })
    for (const text of [
      'breaks after places',
      'fails after places',
      'found and broken',
    ]) {
      asked = 0
      await page.goto(ask(text))
      await expect(
        // the connection is only named when it broke
        page.getByText(
          text === 'fails after places'
            ? 'Something went wrong on our side before the answer was finished.'
            : 'The connection broke before the answer was finished.',
        ),
      ).toBeVisible()
      await expect(page.locator('.ta-matches > li')).toHaveCount(5)
      await page.waitForTimeout(300)
      expect(asked).toBe(1)
      await page.getByRole('button', { name: 'Ask again' }).click()
      await expect.poll(() => asked).toBe(2)
    }
    // nothing had come yet
    await page.goto(ask('breaks early'))
    await expect(
      page.getByText('The connection broke before any place was found.'),
    ).toBeVisible()
    // only the end was lost, and the API still has the answer
    await page.goto(ask('breaks late'))
    await expect(page.getByText('Not checked:')).toBeVisible()
  })
})

test('a search that took too long says so, and asks again only when told @phone', async ({
  page,
  allowResponseStatuses,
}, testInfo) => {
  allowResponseStatuses(503)
  let asked = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  const slow = page.getByText('The search took too long.')
  const again = page.getByRole('button', { name: 'Try again' })

  await page.goto(
    ask(`slow once ${testInfo.project.name} ${testInfo.retry} ${Date.now()}`),
  )
  await expect(slow).toBeVisible()
  await expect(page.getByText('Trying again usually works.')).toBeVisible()
  await expect(page.getByText(/connection/)).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(asked).toBe(1)
  await again.click()
  await expect(
    page.getByRole('link', { name: 'Ton Sai', exact: true }),
  ).toBeVisible()
  await expect(h1(page)).toBeFocused()
  expect(asked).toBe(2)

  asked = 0
  await page.goto(ask('slow twice'))
  await expect(slow).toBeVisible()
  await again.click()
  await expect.poll(() => asked).toBe(2)
  await expect(slow).toBeVisible()
  await page.waitForTimeout(500)
  expect(asked).toBe(2)

  await page.goto(ask('our fault'))
  await expect(
    page.getByText('Something went wrong on our side.'),
  ).toBeVisible()
  // refused before the stream began
  await page.goto(ask('search away'))
  await expect(page.getByText('Search does not work right now.')).toBeVisible()
  await expectNoDocumentOverflow(page)
})

test('opening an answer’s address reads the session once', async ({ page }) => {
  let reads = 0
  await page.route(`${apiOrigin}/v1/session`, async (route) => {
    reads++
    await new Promise((resolve) => setTimeout(resolve, 200))
    await route.fulfill({ headers: corsHeaders(appOrigin), json: guestSession })
  })
  await page.goto(ask('model away'))
  await expect(page.locator('.ta-matches > li')).toHaveCount(5)
  expect(reads).toBe(1)
})

test('leaving stops the question, and coming back asks it again', async ({
  page,
}) => {
  const failed: string[] = []
  page.on('requestfailed', (request) => failed.push(request.method()))
  await page.goto('/')
  await page.getByLabel('Where do you want to go?').fill('still writing')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Ton Sai fits best.')).toBeVisible()
  await page.getByRole('link', { name: 'TravelAmulet', exact: true }).click()
  await expect(h1(page)).toHaveText('Ask in plain English where to go.')
  await expect.poll(() => failed).toContain('POST')
  await page.goBack()
  await expect(page.getByText('Ton Sai fits best.')).toBeVisible()
})

test('an answer says when it was given, and one that is gone asks nothing by itself @phone', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404)
  let asked = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  await page.goto(ask('answered before'))
  await expect(page.getByText(/^Answered December 23 at /)).toBeVisible()
  expect(asked).toBe(1)

  await page.goto(`${ask(question)}&id=ans_old`)
  await expect(h1(page)).toHaveText('This answer is no longer kept')
  await expect(page.getByLabel('Where do you want to go?')).toHaveValue(
    question,
  )
  await page.waitForTimeout(300)
  expect(asked).toBe(1)
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByText('Not checked:')).toBeVisible()
  await expect(page).toHaveURL(/&id=ans_climbing$/)
  expect(asked).toBe(2)

  await page.goto('/answer?id=ans_old')
  await expect(h1(page)).toHaveText('This answer is no longer kept')
  await page.goto('/answer')
  await expect(h1(page)).toHaveText('Ask a question first')
})

test('a copied link opens the same answer for somebody else @phone', async ({
  page,
  browser,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(ask('model away'))
  const places = page.locator('.ta-matches h2')
  await expect(places).toHaveCount(5)
  const names = await places.allTextContents()
  const heading = () => page.locator('.ta-question-foot').boundingBox()
  const list = () => page.locator('.ta-matches').boundingBox()
  const before = [await heading(), await list()]
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  await expect(
    page.locator('main').getByText(/^It works until December 2\d\.$/),
  ).toBeVisible()
  await expect(page.locator('p[role="status"]')).toHaveText(
    /^Link copied\. It works until December 2\d\.$/,
  )
  expect([await heading(), await list()]).toEqual(before)
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible({
    timeout: 6000,
  })

  const copied = await page.evaluate(() => navigator.clipboard.readText())
  const other = await browser.newContext()
  const theirs = await other.newPage()
  let asked = 0
  theirs.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  await theirs.goto(copied)
  await expect(theirs.locator('.ta-matches h2')).toHaveText(names)
  expect(asked).toBe(0)
  await other.close()
})

test('a browser that will not copy shows the address, selected', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await openReady(page, kept('climbing'))
  await page.getByRole('button', { name: 'Copy link' }).click()
  const field = page.getByLabel('Link to this answer')
  await expect(field).toBeFocused()
  await expect(field).toHaveValue(/\/answer\?q=Somewhere.*&id=ans_climbing$/)
  expect(
    await field.evaluate(
      (input: HTMLInputElement) =>
        input.selectionEnd! - input.selectionStart! === input.value.length,
    ),
  ).toBe(true)
})

test('refusals each say what happened and what to do @phone', async ({
  page,
  allowResponseStatuses,
}, testInfo) => {
  allowResponseStatuses(422, 429, 503)
  // what the page shows, its status says to a screen reader
  const status = page.locator('p[role="status"]')
  const shown = page.locator('.ta-lead')
  await page.goto(ask('nothing found'))
  for (const words of [shown, status])
    await expect(words).toHaveText(
      /^I don’t have good information on that\. .*so I won’t guess\.$/,
    )
  await page.goto(ask('free table tonight'))
  for (const words of [shown, status])
    await expect(words).toHaveText(
      /^I don’t have good information on that\. .*A travel guide does not have it\.$/,
    )
  await page.goto(ask('search away'))
  await expect(page.getByText('Search does not work right now.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()
  await expectNoDocumentOverflow(page)

  // the question itself needs another word, so only that is said
  await page.goto(ask('somewhere nice'))
  for (const words of [shown, status])
    await expect(words).toHaveText(
      'That fits almost anywhere. Add a month, an activity or a region.',
    )
  await page.goto(ask('Surfing in Portgual'))
  await page.getByRole('link', { name: '“Surfing in Portugal”' }).click()
  await expect(page).toHaveURL(/\/answer\?.*q=Surfing\+in\+Portugal/)

  await page.goto(ask('refused'))
  const box = page.getByLabel('Where do you want to go?')
  await expect(box).toHaveValue('refused')
  await expect(box).toHaveAccessibleDescription(
    'Write the question in one line.',
  )

  const tooMany = `too many ${testInfo.project.name} ${testInfo.retry} ${Date.now()}`
  await page.goto(ask(tooMany))
  await expect(
    page.getByText('Too many questions in a short time.'),
  ).toBeVisible()
  const again = page.getByRole('button', { name: /^Ask again/ })
  await expect(again).toHaveText('Ask again in 0:01')
  await expect(again).toBeDisabled()
  // Retry-After was one second
  await expect(again).toBeEnabled({ timeout: 3000 })
  await expect(again).toHaveText('Ask again')
  await again.click()
  await expect(page.getByText('Not checked:')).toBeVisible()
})

test('the wait after too many questions is counted, and read out once', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(429)
  await page.clock.install()
  await page.goto(ask('far too many'))
  const again = page.getByRole('button', { name: /^Ask again/ })
  await expect(again).toBeDisabled()
  const [, minutes, seconds] =
    (await again.innerText()).match(/in (\d+):(\d\d)$/) ?? []
  const left = Number(minutes) * 60 + Number(seconds)
  const alert = page.getByRole('alert').filter({ hasText: 'Too many' })
  const said = await alert.innerText()
  await page.clock.runFor((left - 2) * 1000)
  await expect(again).toHaveText(/in 0:0[12]$/)
  await expect(again).toBeDisabled()
  // the count goes on outside what is read out
  expect(await alert.innerText()).toBe(said)
  await page.clock.runFor(3000)
  await expect(again).toBeEnabled()
  await expect(alert).toContainText('You can ask again now.')
})

test('a long search says so once, and a kept answer is not searched', async ({
  page,
}) => {
  await page.clock.install()
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(`${apiOrigin}/v1/answers`, async (route) => {
    await held
    await route.continue()
  })
  await page.goto(ask('model away'))
  const status = page.locator('p[role="status"]')
  await expect(status).toHaveText('Searching the travel guide')
  await page.clock.runFor(3500)
  await expect(status).toHaveText(
    'Still searching. This can take a few seconds.',
  )
  await page.clock.runFor(20_000)
  await expect(status).toHaveText(
    'Still searching. This can take a few seconds.',
  )
  // another question starts to wait from the beginning
  await page.getByRole('button', { name: 'Change question' }).click()
  await page.getByLabel('Your question').fill('one place')
  await page.keyboard.press('Enter')
  await expect(h1(page)).toHaveText('one place')
  await expect(status).toHaveText('Searching the travel guide')
  release()
  await expect(page.locator('.ta-matches > li')).toHaveCount(1)
  // the website's server gives up on this one, so the browser reads it
  await page.goto('/answer?id=ans_slow')
  await expect(status).toHaveText('Loading the answer')
})

for (const [kind, id] of [
  ['written', 'ans_climbing'],
  ['searched', 'ans_searched'],
  ['longer', 'ans_longer'],
])
  test(`a finished ${kind} answer is there before the script, and stays where it stands @phone`, async ({
    page,
  }) => {
    const asked: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/v1/answers')) asked.push(request.url())
    })
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/_next/static/**/*.js', async (route) => {
      await held
      await route.continue()
    })
    // every line that can be read, with the place where it stands
    const lines = () =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            'main :is(h1, h2, blockquote, .ta-find, .ta-climate, .ta-where)',
          ),
        ]
          .filter((line) => line.checkVisibility())
          .map((line) => {
            const { left, top } = line.getBoundingClientRect()
            return `${line.innerText.slice(0, 40)} ${Math.round(left)} ${Math.round(top)}`
          })
          .sort(),
      )
    await page.goto(`/answer?id=${id}`, { waitUntil: 'commit' })
    await expect(page.locator('main h2').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const before = await lines()
    const question = await h1(page).textContent()
    await expect(page).toHaveTitle(`${question} | TravelAmulet`)
    release()
    // when it was given, or where it is saved: only the browser knows
    await expect(page.locator('.ta-age')).not.toBeEmpty()
    expect(await lines()).toEqual(before)
    expect(asked).toEqual([])
  })

test.describe('in another time zone than the server', () => {
  test.use({ timezoneId: 'Pacific/Kiritimati' })
  test('a limit says when it ends in the visitor’s own time', async ({
    page,
  }) => {
    // a page that React had to draw again would say so in the console
    await openReady(page, '/answer?id=ans_limit')
    const local = new Date('2026-12-24T00:00:00Z').toLocaleTimeString('en', {
      timeZone: 'Pacific/Kiritimati',
      hour: 'numeric',
      minute: '2-digit',
    })
    await expect(
      page.getByText(`Written answers return at ${local}.`),
    ).toBeVisible()
  })
})

test('a corrected question is offered beside the places too', async ({
  page,
}) => {
  await page.goto(ask('found and misspelled'))
  await expect(page.locator('[data-place]')).toHaveCount(5)
  await expect(page.getByText('Check the spelling.').last()).toBeVisible()
  await expect(
    page.getByRole('link', { name: '“Climbing in Krabi”' }),
  ).toBeVisible()
})

test('a question is changed in its place, and nothing is sent before Ask @phone', async ({
  page,
}) => {
  let asked = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  await page.goto(ask('model away'))
  const places = page.locator('.ta-matches > li')
  await expect(places).toHaveCount(5)
  const change = page.getByRole('button', { name: 'Change question' })
  const box = page.getByLabel('Your question')
  await change.click()
  await expect(box).toBeFocused()
  await expect(box).toHaveValue('model away')
  await expect(places).toHaveCount(5)
  // both ways out give the focus back
  await page.keyboard.press('Escape')
  await expect(change).toBeFocused()
  await change.press('Enter')
  await page.keyboard.type(', and more')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(change).toBeFocused()
  await expect(h1(page)).toHaveText('model away')
  // the same words keep the answer they have
  await change.click()
  await expect(box).toHaveValue('model away')
  await page.keyboard.press('Enter')
  await expect(change).toBeFocused()
  expect(asked).toBe(1)
  // the cursor stands behind the last word
  await change.click()
  await box.press('Backspace')
  await page.keyboard.type('y again')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/q=model\+away\+again/)
  await expect(h1(page)).toBeFocused()
  await expect.poll(() => asked).toBe(2)
  await expect(box).toHaveCount(0)
  // going back shows the first answer, closed
  await page.goBack()
  await expect(h1(page)).toHaveText('model away')
  await expect(box).toHaveCount(0)
  expect(asked).toBe(2)
})

test('words changed while the answer arrives are kept', async ({ page }) => {
  await page.route(`${apiOrigin}/v1/answers`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    await route.continue()
  })
  await page.goto(ask('model away'))
  await page.getByRole('button', { name: 'Change question' }).click()
  await page.keyboard.type(' in May')
  await expect(page.locator('.ta-matches > li')).toHaveCount(5)
  await expect(page.getByLabel('Your question')).toHaveValue(
    'model away in May',
  )
  await expect(page.getByLabel('Your question')).toBeFocused()
})

test('a page without an answer holds the question in an open box', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404, 429, 503)
  let asked = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') asked++
  })
  const box = page.getByLabel('Your question')
  for (const text of [
    'nothing found',
    'slow twice',
    'far too many',
    'fails after places',
  ]) {
    await page.goto(ask(text))
    await expect(box, text).toHaveValue(text)
    await expect(box).not.toBeFocused()
    await expect(h1(page)).toHaveText(text)
  }
  // the same words are asked again when Ask is pressed
  await page.goto(ask('slow twice'))
  await expect(page.getByText('The search took too long.')).toBeVisible()
  asked = 0
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect.poll(() => asked).toBe(1)
})

test('an empty box says what it needs @phone', async ({ page }) => {
  await page.goto('/')
  const box = page.getByLabel('Where do you want to go?')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(box).toBeFocused()
  await expect(box).toHaveAccessibleDescription('Write a question first.')
  await page.keyboard.type('m')
  await expect(page.getByText('Write a question first.')).toHaveCount(0)
  // the box stands again after the last place
  await page.goto(ask('model away'))
  await expect(
    page.getByRole('heading', { name: 'Ask something else' }),
  ).toBeVisible()
  await box.fill('daily limit')
  await page.keyboard.press('Enter')
  await expect(h1(page)).toHaveText('daily limit')
})

test('a long question is folded, and the first place is on the first screen @phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(ask(longQuestion))
  const first = page.locator('.ta-matches h2').first()
  await expect(first).toBeInViewport()
  const folded = (await bounds(h1(page))).height
  const more = page.getByRole('button', { name: 'Show the whole question' })
  await more.click()
  expect((await bounds(h1(page))).height).toBeGreaterThan(folded * 2)
  await page.getByRole('button', { name: 'Show less' }).click()
  expect((await bounds(h1(page))).height).toBe(folded)
  await expectNoDocumentOverflow(page)
})

test('the source opens and closes from the keyboard @phone', async ({
  page,
}, testInfo) => {
  await openReady(page, kept('climbing'))
  const claim = page
    .locator('.ta-lead')
    .getByRole('link', { name: 'over seven hundred bolted routes' })
  await claim.press('Enter')
  const source = page.getByRole('dialog', { name: 'Rai Leh' })
  await expect(
    source.getByRole('button', { name: 'Close source' }),
  ).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(
    source.getByRole('link', { name: 'Open on Wikivoyage' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(source).toHaveCount(0)
  await expect(claim).toBeFocused()
  if (isPhone(testInfo)) return
  // a pointer leaves the reader in the answer
  await claim.click()
  await expect(source).toBeVisible()
  await expect(source.locator(':focus')).toHaveCount(0)
})

test('on a wide window Tab goes on past the open source, and Escape still closes it', async ({
  page,
}) => {
  await openReady(page, kept('climbing'))
  const claims = page.locator('.ta-lead a')
  await claims.nth(1).press('Enter')
  const source = page.getByRole('dialog')
  const close = source.getByRole('button', { name: 'Close source' })
  await expect(close).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(claims.nth(2)).toBeFocused()
  await expect(source).toBeVisible()
  // and back, from the panel's first control to the sentence
  await page.keyboard.press('Enter')
  await expect(close).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(claims.nth(2)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(source).toHaveCount(0)
  await expect(claims.nth(2)).toBeFocused()
})

test('an open source never covers the sentence it belongs to', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // the panel's place, without its way there
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openReady(page, kept('climbing'))
  const source = page.getByRole('dialog')
  const claims = page.locator('.ta-lead a, .ta-row .ta-claim')
  await expect(claims.first()).toBeVisible()
  const count = await claims.count()
  expect(count).toBeGreaterThan(20)
  for (let at = 0; at < count; at++) {
    const claim = claims.nth(at)
    await claim.focus()
    await page.keyboard.press('Enter')
    await expect(claim).toHaveAttribute('aria-expanded', 'true')
    // where it comes to stand, not where the one before it stood
    await expect
      .poll(
        async () => {
          const [panel, sentence] = [
            (await source.boundingBox())!,
            (await claim.boundingBox())!,
          ]
          return (
            sentence.x + sentence.width <= panel.x ||
            sentence.x >= panel.x + panel.width ||
            sentence.y >= panel.y + panel.height ||
            sentence.y + sentence.height <= panel.y
          )
        },
        await claim.innerText(),
      )
      .toBe(true)
  }
})

test('the first Tab offers to skip to the content', async ({ page }) => {
  await page.goto('/changes')
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('link', { name: 'Skip to the content' }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})

test('choosing a month changes the question, and the home page’s order', async ({
  page,
}) => {
  await openReady(page, kept('climbing'))
  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'warm in March',
  )
  await page.getByRole('button', { name: 'Back to February' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'warm in February',
  )
  await page.goto('/')
  // the year starts at this month, whichever it is
  const first = page.locator('[data-place]').first()
  await page.getByRole('button', { name: 'June', exact: true }).click()
  await page
    .getByRole('region', { name: /^Warmest first/ })
    .evaluate((year) => year.scrollIntoView())
  const box = (await first.locator('.ta-strip').boundingBox())!
  await page.mouse.click(box.x + (box.width * 1.5) / 12, box.y + box.height / 2)
  await expect(first).toHaveAttribute('data-place', 'hampi')
  const now = (await first.locator('.ta-strip').boundingBox())!
  await page.mouse.click(now.x + (now.width * 7.5) / 12, now.y + now.height / 2)
  await expect(
    page.getByRole('heading', { name: 'Warmest first in August' }),
  ).toBeVisible()
  await expect(first).not.toHaveAttribute('data-place', 'hampi')
})

test('a question without a month shows the whole year until one is chosen', async ({
  page,
}) => {
  await openReady(page, kept('aurora'))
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
  await openReady(page, kept('surf'))
  await expect(page.getByText('July at La Libertad:')).toBeVisible()
  await expect(page.getByText('July at Santa Catalina:')).toBeVisible()
})

test('a larger place names the town of its weather in the heading, and introduces itself', async ({
  page,
  request,
}) => {
  await page.goto('/place/el-salvador')
  await expect(
    page.getByRole('heading', {
      name: /^Usual high and low at La Libertad,\s°F$/,
    }),
  ).toBeVisible()
  const meta = async (path: string, name: string) =>
    (await (await request.get(path)).text()).match(
      new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`),
    )?.[1]
  expect(await meta('/place/hampi', 'og:title')).toBe('Hampi, India')
  expect(await meta('/place/hampi', 'og:description')).toMatch(/^Hampi /)
  expect(await meta('/place/hampi', 'description')).toMatch(/^Hampi /)
})

test('an answer opened by its id names the tab after its question', async ({
  page,
}) => {
  await openReady(page, kept('climbing'))
  await expect(page).toHaveTitle(`${question} | TravelAmulet`)
})

test('a trip is saved, opened, named, removed and put back @phone', async ({
  page,
}) => {
  const calls = await mockTrips(page)
  await openReady(page, kept('lakes'))
  await page.getByRole('button', { name: 'Save trip' }).click()
  await page.getByRole('link', { name: 'See saved trips' }).click()
  await expect(page).toHaveURL(/\/app\/trips$/)
  const trips = page.locator('.ta-trips > li')
  await expect(trips).toHaveCount(3)
  await trips.first().getByRole('link').click()
  await expect(
    page.getByText('This is the answer as it was that day.'),
  ).toBeVisible()
  await expect(page.getByText('Bled fits best.')).toBeVisible()
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Saved trips' })
    .click()

  await trips
    .first()
    .getByRole('button', { name: /^Rename/ })
    .click()
  await page.getByLabel('Name of this trip').fill('Lakes with my sister')
  await page.keyboard.press('Enter')
  await expect(
    trips.first().getByRole('link', { name: 'Lakes with my sister' }),
  ).toBeVisible()
  await expect(
    trips.first().getByRole('button', { name: /^Rename/ }),
  ).toBeFocused()

  await trips
    .first()
    .getByRole('button', { name: /^Remove/ })
    .click()
  await expect(
    trips.first().getByText('Lakes with my sister was removed.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(
    trips.first().getByRole('link', { name: 'Lakes with my sister' }),
  ).toBeVisible()
  await expect(trips).toHaveCount(3)
  expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(2)
  await expectNoDocumentOverflow(page)
})

test('trips that cannot be saved, read or changed say why', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404, 409, 500)
  await mockTrips(page)
  const refuse = (path: string, method: string, status: number, code: string) =>
    page.route(`${apiOrigin}${path}`, (route) =>
      route.request().method() === method
        ? route.fulfill({
            status,
            headers: corsHeaders(appOrigin),
            contentType: 'application/problem+json',
            body: JSON.stringify({
              type: 'about:blank',
              title: code,
              status,
              code,
            }),
          })
        : route.fallback(),
    )
  await refuse('/v1/trips', 'POST', 409, 'trip_limit_reached')
  await openReady(page, kept('lakes'))
  await page.getByRole('button', { name: 'Save trip' }).click()
  await expect(page.getByText(/^You have 100 saved trips/)).toBeVisible()

  await refuse('/v1/trips/*', 'PATCH', 500, 'internal_error')
  await refuse('/v1/trips/*', 'DELETE', 500, 'internal_error')
  await page.goto('/app/trips')
  await page
    .getByRole('button', { name: /^Rename/ })
    .first()
    .click()
  await page.getByLabel('Name of this trip').fill('Name')
  await page.keyboard.press('Enter')
  await expect(page.getByText('The name was not saved.')).toBeVisible()
  await expect(page.getByLabel('Name of this trip')).toBeFocused()
  await page.keyboard.press('Escape')
  await page
    .getByRole('button', { name: /^Remove/ })
    .first()
    .click()
  await expect(page.getByText('The trip was not removed.')).toBeVisible()
  await expect(page.locator('.ta-trips > li')).toHaveCount(2)

  await page.goto('/app/trips/unknown')
  await expect(h1(page)).toHaveText('This trip is not saved')
  await refuse('/v1/trips?*', 'GET', 500, 'internal_error')
  await page.goto('/app/trips')
  await expect(
    page.getByText('Your saved trips could not be loaded.'),
  ).toBeVisible()
})

test('no trips yet says how to get one', async ({ page }) => {
  await mockTrips(page, [])
  await page.goto('/app/trips')
  await expect(page.getByText('You have no saved trips.')).toBeVisible()
})

test('signed out, saving leads to sign-in and trips stay closed', async ({
  page,
}) => {
  await asGuest(page)
  await openReady(page, kept('lakes'))
  await page.getByRole('link', { name: 'Sign in to save' }).click()
  await expect(page).toHaveURL(/\/auth\?save=ans_lakes$/)
  await page.goto('/app/trips')
  await expect(page).toHaveURL(/\/auth\?for=trips$/)
  await expect(h1(page)).toHaveText('Sign in to see your saved trips')
  await page.getByRole('link', { name: 'Sign in with password' }).click()
  await expect(page).toHaveURL(/\/auth\/password\?for=trips$/)
  await expect(h1(page)).toHaveText('Sign in to see your saved trips')
})

const closedSession = {
  ...guestSession,
  public_config: { ...guestSession.public_config, email_enabled: false },
}

test('while nobody can sign in, no public page leads to a closed door @phone', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404)
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers: corsHeaders(appOrigin), json: closedSession }),
  )
  for (const path of [
    '/',
    kept('climbing'),
    ask('model away'),
    '/place/hampi',
    '/place/atlantis',
    '/changes',
    '/how-it-works',
    '/credits',
    '/legal/terms',
    '/docs/introduction',
  ]) {
    const session = page.waitForResponse(`${apiOrigin}/v1/session`)
    await page.goto(path)
    await session
    await expect(h1(page)).toBeVisible()
    await expect(
      page.locator('a[href^="/auth"], a[href^="/app"]'),
      path,
    ).toHaveCount(0)
  }
  // the pages themselves still answer, and lead on
  await page.goto('/app/trips')
  await expect(h1(page)).toHaveText('Sign-in is not open yet')
  await page.getByRole('link', { name: 'Ask a question' }).click()
  await expect(page).toHaveURL(`${appOrigin}/`)
})

test('the header follows the session @phone', async ({ page }, testInfo) => {
  const links = page.getByRole('banner').getByRole('link')
  const visible = async () => (await links.allInnerTexts()).filter(Boolean)
  const site = ['How it works', 'Code']
  let session: object = closedSession
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({ headers: corsHeaders(appOrigin), json: session }),
  )
  await page.goto('/how-it-works')
  await expect.poll(visible).toEqual(['TravelAmulet', ...site])
  await expect(links.filter({ hasText: 'How it works' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(links.filter({ hasText: 'Code' })).toHaveAccessibleName(
    'Code on GitHub',
  )
  const rest = isPhone(testInfo) ? [] : site
  session = {
    ...closedSession,
    public_config: {
      ...closedSession.public_config,
      github_oauth_enabled: true,
    },
  }
  await page.reload()
  await expect
    .poll(visible)
    .toEqual(['TravelAmulet', 'Saved trips', 'Sign in', ...rest])
  session = { ...guestSession, ...authenticatedSession }
  await page.reload()
  await expect
    .poll(visible)
    .toEqual(['TravelAmulet', 'Saved trips', 'Account', ...rest])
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
  await openReady(page, kept('climbing'))
  await expect(page.getByText('Ton Sai fits best.')).toBeVisible()
  // nobody knows whether sign-in works, so nothing leads to it
  await expect(page.locator('a[href^="/auth"], a[href^="/app"]')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  const before = reads
  expect(before).toBe(1)
  await page.goto('/app/trips')
  await expect(
    page.getByRole('heading', { name: 'Your saved trips could not be loaded' }),
  ).toBeVisible()
  await page.waitForTimeout(500)
  expect(reads - before).toBeLessThanOrEqual(2)
})

test('a place, the changes page and a missing page stand in the same frame @phone', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(404)
  await page.goto('/place/hampi?answer=ans_climbing&month=2')
  await expect(h1(page)).toHaveText('Hampi')
  await expect(page.locator('mark').first()).toContainText(
    'millions of boulders',
  )
  await expect(page.getByText('February:')).toBeVisible()
  await page.goto('/place/too-large')
  await expect(page.getByText('No climate for this area.')).toBeVisible()
  await expect(page.getByText(/one country at a time/)).toBeVisible()
  // one frame, and a box to go on from
  expect((await page.goto('/place/atlantis'))?.status()).toBe(404)
  await expect(h1(page)).toHaveText('We have no page for this place')
  await expect(page).toHaveTitle(/^We have no page for this place/)
  await expect(page.locator('header')).toHaveCount(1)
  await expect(page.locator('footer')).toHaveCount(1)
  await expect(page.getByLabel('Where do you want to go?')).toBeVisible()
  await page.goto('/place')
  await expect(page).toHaveURL(`${appOrigin}/`)
  await page.goto('/legal')
  await expect(page).toHaveURL(`${appOrigin}/legal/terms`)
  await page.goto('/changes')
  await expect(h1(page)).toHaveText('Edits become searchable in seconds')
  await expect(page.getByText(/^Newest: /)).toHaveText(
    /^Newest: Baku, edited 5:34 AM UTC, in search 11\ss later\.$/,
  )
  await expect(
    page.getByText(/^Every edit .* since December 23, 2026, /),
  ).toBeVisible()
  await expect(page.getByText(/only some of the edits/)).toHaveCount(1)
  // the bot's edits wait behind one row, wherever in the day they were made
  const edits = page.locator('.ta-recent tbody tr').filter({ visible: true })
  await expect(edits).toHaveCount(10)
  await expect(edits.first()).toContainText(/Tumbarumba[^]*2\ss later/)
  await page.getByText('3 edits by a link-checking bot').click()
  await expect(edits).toHaveCount(13)
  await page.getByRole('button', { name: 'Show older changes' }).click()
  await expect.poll(() => edits.count()).toBeGreaterThan(13)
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

test('a place opens with what it is, and its month and answer stay in the address @phone', async ({
  page,
}) => {
  await page.goto('/place/hampi?answer=ans_climbing&month=2')
  const back = page.getByRole('link', { name: `Your answer: ${question}` })
  await expect(back).toHaveAttribute('href', /id=ans_climbing/)
  await expect(page.locator('h1 + p')).toHaveText(/^Hampi .*\.$/)
  await expect(page.locator('figcaption')).toContainText(/Warmest: \w+/)
  // the sentence, the advisory and the start of the year are on the first screen
  const { height } = page.viewportSize()!
  const months = await bounds(page.locator('.ta-plot'))
  expect(months.y).toBeLessThan(height)
  expect((await bounds(back)).height).toBeLessThan(50)

  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page).toHaveURL(/\?answer=ans_climbing&month=3$/)
  await page.reload()
  await expect(page.locator('figure output')).toHaveText('March')
  await expect(page.getByText('March:')).toBeVisible()
})

test('How it works opens with the newest edit and three numbers @phone', async ({
  page,
}) => {
  await page.goto('/how-it-works')
  const { height } = page.viewportSize()!
  const live = page.getByText(/^Newest edit in search: Baku, .* 11\ss after/)
  await expect(live).toBeVisible()
  const numbers = page.getByRole('list', { name: 'Measured' })
  const first = await bounds(numbers.getByRole('listitem').first())
  expect(first.y + first.height).toBeLessThan(height)
})

test('the home page lists the three newest edits by people', async ({
  page,
}) => {
  await page.goto('/')
  const edits = page.locator('.ta-recent tbody tr')
  await expect(edits).toHaveCount(3)
  // a bot made the two before it
  await expect(edits.first()).toContainText('Tumbarumba')
})

test('a place leads with what was found for the question, and leads on @phone', async ({
  page,
}) => {
  await page.goto('/place/hampi?answer=ans_searched&month=2')
  const found = page.locator('section').filter({
    has: page.getByRole('heading', {
      name: 'Found for your question',
      exact: true,
    }),
  })
  // the words that search matched, open, and not in yellow
  await expect(found.locator('dd b').first()).toBeVisible()
  await expect(page.locator('mark')).toHaveCount(0)
  // it is the first thing after the year
  const next = page.locator('figure + section h2').first()
  await expect(next).toHaveText('Found for your question')

  // the other places keep the answer and the month
  await page.getByRole('button', { name: 'Next month' }).click()
  const also = page.locator('.ta-also')
  await expect(also.getByRole('listitem')).toHaveCount(4)
  await expect(also.getByText('Weather at the south coast')).toBeVisible()
  await expect(also.getByRole('link').first()).toHaveAttribute(
    'href',
    /^\/place\/[\w-]+\?answer=ans_searched&month=3$/,
  )

  // an example fills the box and asks nothing
  const example = page.locator('.ta-fill button').first()
  const words = (await example.textContent())!
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByText('Write a question first.')).toBeVisible()
  await example.click()
  await expect(page.getByText('Write a question first.')).toHaveCount(0)
  const box = page.getByLabel('Where do you want to go?')
  await expect(box).toHaveValue(words)
  await expect(box).toBeFocused()
  await expect(page).toHaveURL(/\/place\/hampi/)
})

test('a place page is whole without its answer, and without script', async ({
  page,
  browser,
}) => {
  // the API still names the cited words when the answer comes too late
  await page.goto('/place/hampi?answer=ans_slow&month=2')
  await expect(page.locator('mark').first()).toBeVisible()
  await expect(page.locator('.ta-also')).toHaveCount(0)
  // without a chart of its own, the other places' weather brings its source
  await page.goto('/place/no-weather?answer=ans_searched')
  await expect(
    page.locator('.ta-also').getByRole('link', { name: 'Open-Meteo.com' }),
  ).toBeVisible()
  await page.goto('/place/hampi?answer=ans_gone')
  await expect(
    page.getByRole('heading', { name: 'What the guide says' }),
  ).toBeVisible()
  await expect(page.getByText('for your question')).toHaveCount(0)

  // a chapter opens in place
  await page.goto('/place/hampi')
  const chapter = page.locator('details').last()
  await expect(chapter.locator('.ta-passage').first()).toBeHidden()
  await chapter.locator('summary').click()
  await expect(chapter.locator('.ta-passage').first()).toBeVisible()

  // an area too large for one climate names places inside it at once
  await page.goto('/place/too-large')
  await expect(page.locator('.ta-notice + section h2')).toHaveText(
    'Places in Scandinavia',
  )
  await expect(
    page.getByRole('link', { name: 'Hampi', exact: true }),
  ).toBeVisible()

  const context = await browser.newContext({
    baseURL: appOrigin,
    javaScriptEnabled: false,
  })
  const plain = await context.newPage()
  await plain.goto('/place/hampi')
  await plain.locator('summary').first().click()
  await expect(plain.locator('details .ta-passage').first()).toBeVisible()
  await context.close()
})

test('Back to a place shows the month that was chosen there', async ({
  page,
}) => {
  await page.goto('/place/below-another?answer=ans_surf&month=7')
  await page.getByRole('button', { name: 'Next month' }).click()
  const above = page
    .getByRole('navigation', { name: 'Where this is' })
    .getByRole('link', { name: 'El Salvador' })
  await expect(above).toHaveAttribute(
    'href',
    '/place/el-salvador?answer=ans_surf&month=8',
  )
  await above.click()
  await expect(h1(page)).toHaveText('El Salvador')
  await expect(page.locator('figure output')).toHaveText('August')
  await page.goBack()
  await expect(h1(page)).not.toHaveText('El Salvador')
  await expect(page.locator('figure output')).toHaveText('August')
})

test('an advisory is short on a phone, and in full from level 3 on @phone', async ({
  page,
}, testInfo) => {
  const phone = isPhone(testInfo)
  const shown = page.locator('.ta-advisory').filter({ visible: true })
  await page.goto('/place/tromso')
  await expect(shown).toHaveText(
    phone
      ? /^US advisory: level 1, \w+ \d+, \d{4}$/
      : /^US State Department Level 1: Exercise normal precautions, issued /,
  )
  await page.goto('/place/level-4')
  await expect(shown).toHaveText(
    /^US State Department Level 4: Do not travel, for armed conflict, issued /,
  )
})

test('a place without weather looks again when asked', async ({ page }) => {
  await page.goto('/place/no-weather')
  const status = page.locator('.ta-notice [role="status"]')
  await expect(status).toHaveText(/^It usually comes within a minute/)
  await page.getByRole('button', { name: 'Look again' }).click()
  await expect(status).toHaveText(/^Still nothing\./)
  await expect(page.getByRole('button', { name: 'Look again' })).toBeFocused()
  // once it has come, the chart takes the place and the focus of the button
  await page.goto(`/place/weather-${randomUUID()}`)
  await page.getByRole('button', { name: 'Look again' }).click()
  await expect(
    page.getByRole('heading', { name: /^Usual high and low/ }),
  ).toBeFocused()
  // a reader who has moved on meanwhile keeps the focus
  for (const elsewhere of [
    page.getByRole('link', { name: 'How it works' }).first(),
    page.getByRole('main'),
  ]) {
    await page.goto(`/place/weather-${randomUUID()}`)
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const refresh = '**/place/weather-*'
    await page.route(refresh, async (route) => {
      await held
      await route.continue()
    })
    await page.getByRole('button', { name: 'Look again' }).click()
    await elsewhere.focus()
    release()
    await expect(
      page.getByRole('heading', { name: /^Usual high and low/ }),
    ).toBeVisible()
    await expect(elsewhere).toBeFocused()
    await page.unroute(refresh)
  }
})

test('a place says why its weather is missing, and offers only what can work @phone', async ({
  page,
}) => {
  const status = page.locator('.ta-notice [role="status"]')
  const look = page.getByRole('button', { name: 'Look again' })
  await page.goto('/place/no-weather-queued')
  await expect(status).toHaveText(/^It is on its way\./)
  await look.click()
  await expect(status).toHaveText(/^It is still on its way\./)
  await page.goto('/place/no-weather-failed')
  await expect(status).toHaveText(/^We could not read it/)
  await look.click()
  await expect(status).toHaveText(/^We still could not read it\./)
  await page.goto('/place/no-weather-limit')
  await expect(status).toContainText('is used up. It resets at')
  await expect(look).toHaveCount(0)
  // a limit that is over is no reason any more
  await page.goto('/place/no-weather-over')
  await expect(status).toHaveText(/^It usually comes within a minute/)
  await expect(look).toBeVisible()
})

test('another reason after looking again moves nothing below it @phone', async ({
  page,
}) => {
  const status = page.locator('.ta-notice [role="status"]')
  for (const [state, said] of [
    ['limit', /is used up\./],
    ['failed', /^We could not read it from the weather source\./],
  ] as const) {
    await openReady(page, `/place/then-${state}-${randomUUID()}`)
    const below = page.locator('.ta-notice + *')
    const before = await bounds(below)
    await page.getByRole('button', { name: 'Look again' }).click()
    await expect(status).toHaveText(said)
    expect(await bounds(below)).toEqual(before)
    // where the button is gone, the focus is on what came instead of it
    await expect(
      state === 'limit'
        ? status
        : page.getByRole('button', { name: 'Look again' }),
    ).toBeFocused()
  }
})

test.describe('missing weather, far from the server’s time zone', () => {
  test.use({ timezoneId: 'Asia/Kolkata' })
  test('every kind of answer gives the reason, with the reset in local time', async ({
    page,
  }) => {
    const used = /allowance from the free weather source is used up/
    await page.goto('/place/no-weather-limit')
    await expect(page.getByText(used)).toContainText(/resets at 5:30\sAM\./)
    for (const [kind, count] of [
      ['some', 2],
      ['written', 2],
      ['no', 1],
    ] as const) {
      await openReady(page, kept(`${kind}_limit`))
      const limit = page.getByText(used)
      await expect(limit).toHaveCount(count)
      await expect(limit.first()).toContainText(/until 5:30\sAM\./)
      await openReady(page, kept(`${kind}_queued`))
      await expect(page.getByText(/Look on .+ in a minute\./)).toHaveCount(
        count,
      )
      await openReady(page, kept(`${kind}_failed`))
      await expect(page.getByText(/We could not read it\./)).toHaveCount(count)
      // written before the reset, and read after it
      await openReady(page, kept(`${kind}_over`))
      await expect(
        page.getByText(/^No weather for th(is place|ese places) yet\.$/),
      ).toHaveCount(count)
    }
    // a new question can get an answer from before the reset too
    await page.goto(ask('some weather over'))
    await expect(
      page.getByText(/^No weather for this place yet\.$/),
    ).toHaveCount(2)
  })
})

test('a saved trip does not repeat a limit that is over', async ({ page }) => {
  await mockTrips(page)
  const trip = apiTrip('trip-climbing')!
  const at = (place: number, resets: string) =>
    Object.assign(trip.answer.places[place]!.place, {
      climate: null,
      climate_status: 'unavailable',
      climate_reason: 'daily_limit',
      climate_retry_at: resets,
    })
  at(1, '2026-12-24T00:00:00Z')
  at(3, '2099-01-01T00:00:00Z')
  await page.route(`${apiOrigin}/v1/trips/${trip.id}`, (route) =>
    route.fulfill({ headers: corsHeaders(appOrigin), json: trip }),
  )
  await page.goto(`/app/trips/${trip.id}`)
  await expect(page.getByText(/^No weather for this place yet\.$/)).toHaveCount(
    1,
  )
  await expect(page.getByText(/is used up until/)).toHaveCount(1)
})

test('every page fits every width', async ({ page }) => {
  test.setTimeout(120_000)
  await mockTrips(page)
  for (const width of [320, 390, 768, 1099, 1100, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of [
      '/',
      kept('climbing'),
      kept('japan'),
      kept('aurora'),
      kept('surf'),
      ask('daily limit'),
      ask('live search'),
      '/place/tromso',
      '/changes',
      '/how-it-works',
      '/app/trips',
    ]) {
      await page.goto(path)
      await expect(h1(page)).toBeVisible()
      await expectNoDocumentOverflow(page, `${path} at ${width}`)
      await page.evaluate(() => document.fonts.ready)
      const brand = await bounds(page.locator('.ta-brand'))
      const links = await bounds(page.locator('.ta-top nav'))
      // beside the name, or below it where a scroll bar leaves no room
      const clear =
        brand.x + brand.width < links.x || brand.y + brand.height <= links.y
      expect(clear, `${path} at ${width}`).toBe(true)
    }
  }
})

test('the health check answers without the API', async ({ request }) => {
  const response = await request.get('/healthz')
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ status: 'ok' })
})
