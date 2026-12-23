/**
 * Captures every final screen, desktop and phone, with Chromium.
 *   bun run build:verify && bunx next start -p 3100
 *   bun design/round-2/capture.ts [part of a name]
 * Signed-in pages get their API replies from mocks, never from an account.
 */
import { chromium, type Page } from '@playwright/test'

const origin = process.env.ORIGIN ?? 'http://127.0.0.1:3100'
const part = process.argv[2] ?? ''
const day = '2026-12-22T18:40:00Z'

const session = (authenticated: boolean) => ({
  authenticated,
  requires_onboarding: false,
  refresh_required: false,
  csrf_token: 'capture',
  ...(authenticated && {
    user: {
      id: 'user',
      email: 'robin.park@example.com',
      created_at: day,
      has_password: true,
    },
    profile: {
      id: 'profile',
      user_id: 'user',
      name: 'Robin Park',
      onboarded_at: day,
      created_at: day,
      updated_at: day,
    },
  }),
  public_config: {
    app_name: 'TravelAmulet',
    app_env: 'test',
    app_url: origin,
    support_email: 'hello@example.com',
    google_oauth_enabled: true,
    github_oauth_enabled: true,
  },
  recent_auth: { verified: true, expires_at: '2099-01-01T00:00:00Z' },
})

const replies: Record<string, unknown> = {
  '/v1/account/sign-in-methods': {
    password: { enabled: true },
    email_code: { email: 'robin.park@example.com' },
    oauth_identities: [],
  },
  '/v1/account/sessions': {
    items: [
      {
        id: 'session',
        current: true,
        status: 'active',
        user_agent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        ip_address: '198.51.100.23',
        created_at: day,
        last_seen_at: day,
        expires_at: '2027-01-01T00:00:00Z',
      },
    ],
  },
  '/v1/account/api-keys': {
    items: [
      {
        id: 'key',
        name: 'Trip export',
        key_id: 'ak_export',
        key_prefix: 'example_export_c5a2',
        actions: ['account:read', 'trips:read'],
        status: 'active',
        availability: 'active',
        ip_allowlist: [],
        created_at: day,
        updated_at: day,
      },
    ],
    limit: 25,
    total_count: 1,
    page_start: 0,
  },
}

type Shot = {
  name: string
  path: string
  guest?: boolean
  at?: number
  act?: (page: Page) => Promise<void>
}

const shots: Shot[] = [
  { name: 'home', path: '/', guest: true },
  { name: 'answer', path: '/answer?q=climbing' },
  {
    name: 'answer-source-open',
    path: '/answer?q=climbing',
    act: (page) =>
      page.getByRole('link', { name: /Bolts rust near the sea/ }).click(),
  },
  {
    name: 'answer-other-criterion',
    path: '/answer?q=climbing',
    act: (page) => page.getByRole('link', { name: 'safe to go alone' }).click(),
  },
  {
    name: 'answer-other-month',
    path: '/answer?q=lakes',
    act: async (page) => {
      const next = page.locator('.ta-month button:visible').last()
      for (let i = 0; i < 4; i++) await next.click()
    },
  },
  {
    name: 'answer-streaming',
    path: '/answer?q=climbing&state=streaming',
    at: 3600,
  },
  { name: 'answer-search-only', path: '/answer?q=climbing&state=search-only' },
  { name: 'answer-daily-limit', path: '/answer?q=climbing&state=limited' },
  { name: 'answer-loading', path: '/answer?q=climbing&state=loading' },
  { name: 'answer-error', path: '/answer?q=climbing&state=error' },
  {
    name: 'answer-rate-limited',
    path: '/answer?q=climbing&state=rate-limited',
  },
  { name: 'shape-one-criterion-no-month', path: '/answer?q=aurora' },
  { name: 'shape-no-month', path: '/answer?q=springs' },
  { name: 'shape-countries', path: '/answer?q=surf' },
  {
    name: 'no-information',
    path: '/answer?ask=Which+town+in+Tokelau+has+the+best+indoor+climbing+gym%3F',
  },
  { name: 'place', path: '/place/ton-sai?q=climbing' },
  { name: 'place-no-advisory', path: '/place/fairbanks?q=aurora' },
  { name: 'changes', path: '/changes' },
  { name: 'trips', path: '/app/trips' },
  { name: 'trip', path: '/app/trips/trip-japan' },
  {
    name: 'trips-empty',
    path: '/app/trips',
    act: async (page) => {
      for (let i = 0; i < 2; i++)
        await page
          .getByRole('button', { name: /^Remove/ })
          .first()
          .click()
    },
  },
  { name: 'sign-in', path: '/auth', guest: true },
  { name: 'sign-in-password', path: '/auth/password', guest: true },
  { name: 'account', path: '/app/settings' },
  { name: 'account-sessions', path: '/app/settings?tab=sessions' },
  { name: 'account-api-keys', path: '/app/settings?tab=api-credentials' },
  { name: 'not-found', path: '/nowhere', guest: true },
]

const sizes = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]

const browser = await chromium.launch()
for (const size of sizes)
  for (const shot of shots.filter((item) => item.name.includes(part))) {
    const phone = size.name === 'phone'
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: phone ? 2 : 1,
      isMobile: phone,
      hasTouch: phone,
      timezoneId: 'UTC',
    })
    await context.route('**/v1/**', (route) => {
      const path = new URL(route.request().url()).pathname
      const json =
        path === '/v1/session' ? session(!shot.guest) : replies[path]
      return json
        ? route.fulfill({
            json,
            headers: {
              'access-control-allow-origin': origin,
              'access-control-allow-credentials': 'true',
            },
          })
        : route.abort()
    })
    const page = await context.newPage()
    await page.goto(`${origin}${shot.path}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(shot.at ?? 900)
    if (shot.act) {
      await shot.act(page)
      await page.waitForTimeout(1200)
    }
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    if (over > 0) {
      process.exitCode = 1
      console.log(`${shot.name} ${size.name}: ${over}px too wide`)
    }
    const file = `design/round-2/${shot.name}-${size.name}`
    await page.screenshot({ path: `${file}.png` })
    const tall = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight + 40,
    )
    // the whole page too, where the first screen does not hold it
    if (tall && !shot.at && !shot.name.includes('source-open'))
      await page.screenshot({ path: `${file}-full.png`, fullPage: true })
    await context.close()
  }
await browser.close()
