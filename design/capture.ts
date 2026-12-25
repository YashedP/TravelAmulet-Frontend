/**
 * Captures the product's screens, desktop and phone, with Chromium.
 *
 *   ORIGIN=https://travelamulet.yashjani.com bun design/capture.ts live <folder>
 *   bun design/capture.ts sample <folder> [part of a name]
 *
 * `sample` needs the built site and the API of the browser tests:
 *   bun e2e/content-server.ts & SERVER_API_ORIGIN=http://127.0.0.1:8090 \
 *     bunx next start --hostname 127.0.0.1 -p 3100
 * `live` asks real questions once each and reuses the finished answer for the
 * second size, because a visitor has ten questions.
 */
import { chromium, type Page } from '@playwright/test'

const [set = 'sample', folder = '/tmp', part = ''] = process.argv.slice(2)
const live = set === 'live'
const origin = process.env.ORIGIN ?? 'http://127.0.0.1:3100'
const ask = (q: string) => `/answer?${new URLSearchParams({ q })}`

type Shot = { name: string; path: string; act?: (page: Page) => Promise<void> }
const more = (page: Page) =>
  page
    .getByRole('button', { name: /^Show the whole passage/ })
    .first()
    .click()

const liveShots: Shot[] = [
  { name: 'home', path: '/' },
  {
    name: 'ask-climbing-february',
    path: ask(
      'Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone',
    ),
  },
  ...(process.env.QUESTIONS ?? '')
    .split('|')
    .filter(Boolean)
    .map((q, index) => ({ name: `ask-${index + 2}`, path: ask(q) })),
  { name: 'place-lisbon', path: '/place/lisbon' },
  { name: 'place-without-climate', path: '/place/tromso' },
  { name: 'place-region-without-country', path: '/place/scandinavia' },
  { name: 'place-unknown', path: '/place/atlantis' },
  { name: 'changes', path: '/changes' },
  { name: 'sign-in', path: '/auth' },
]
const sampleShots: Shot[] = [
  { name: 'home', path: '/' },
  { name: 'search-real', path: ask('live search') },
  { name: 'search-real-open', path: ask('live search'), act: more },
  { name: 'search-climate', path: ask('model away') },
  { name: 'search-daily-limit', path: ask('daily limit') },
  { name: 'cut-off', path: ask('breaks after places') },
  { name: 'nothing', path: ask('nothing found') },
  { name: 'written', path: '/answer?id=ans_climbing' },
  { name: 'writing', path: ask('still writing') },
  { name: 'too-many', path: ask(`too many ${Date.now()}`) },
  { name: 'place-from-answer', path: '/place/hampi?answer=ans_climbing&month=2' },
  { name: 'place-no-country', path: '/place/too-large' },
  { name: 'changes', path: '/changes' },
  { name: 'expired', path: '/answer?id=ans_old' },
]

const reached = new Map<string, string>()
const browser = await chromium.launch()
for (const [size, width, height] of [
  ['desktop', 1440, 900],
  ['phone', 390, 844],
] as const)
  for (const shot of (live ? liveShots : sampleShots).filter(({ name }) =>
    name.includes(part),
  )) {
    const phone = size === 'phone'
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: phone ? 2 : 1,
      isMobile: phone,
      hasTouch: phone,
    })
    if (!live)
      await context.route('**/v1/session', (route) =>
        route.fulfill({
          json: {
            authenticated: false,
            requires_onboarding: false,
            refresh_required: false,
            csrf_token: 'capture',
            public_config: {
              google_oauth_enabled: false,
              github_oauth_enabled: false,
            },
          },
          headers: {
            'access-control-allow-origin': origin,
            'access-control-allow-credentials': 'true',
          },
        }),
      )
    const page = await context.newPage()
    await page.goto(origin + (reached.get(shot.name) ?? shot.path))
    await page.evaluate(() => document.fonts.ready)
    await page
      .getByText('Searching the travel guide')
        .first()
      .waitFor({ state: 'detached', timeout: 30_000 })
    await page.waitForTimeout(900)
    const address = new URL(page.url())
    if (live && address.searchParams.has('id'))
      reached.set(shot.name, address.pathname + address.search)
    if (shot.act) await shot.act(page)
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    if (over > 0) {
      process.exitCode = 1
      console.log(`${shot.name} ${size}: ${over}px too wide`)
    }
    const file = `${folder}/${shot.name}-${size}`
    await page.screenshot({ path: `${file}.png` })
    const tall = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight + 40,
    )
    if (tall) await page.screenshot({ path: `${file}-full.png`, fullPage: true })
    await context.close()
  }
await browser.close()
