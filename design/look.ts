/**
 * Looks at every page and state on the sample data at three widths, so a change
 * of scale can be shown to change nothing else.
 *
 *   bun design/look.ts <folder> [name,name]          pictures and look.json,
 *                                                  all or the ones whose name holds one of these
 *   bun design/look.ts compare <before> <after>      what differs, and counts
 *
 * Needs the built site and the API of the browser tests (Chromium only):
 *   bun run build:verify
 *   bun e2e/content-server.ts & SERVER_API_ORIGIN=http://127.0.0.1:8090 \
 *     bunx next start --hostname 127.0.0.1 -p 3100
 */
import { mkdirSync } from 'node:fs'

import {
  chromium,
  type Browser,
  type BrowserContextOptions,
  type Page,
  type Route,
} from '@playwright/test'
import sharp from 'sharp'

import {
  authenticatedSession,
  fulfillAPIRequest,
  guestSession,
} from '../e2e/authenticated-app.fixture'
import { longQuestion } from '../e2e/travel-api'
import { apiTrip, apiTrips } from '../src/fixtures/travel/api-example'
import type { ApiTripSummary } from '../src/lib/api/travel-types'

export const origin = 'http://127.0.0.1:3100'
const ask = (q: string) => `/answer?${new URLSearchParams({ q })}`

type Group = 'product' | 'account' | 'content'
export type Shot = {
  name: string
  path: string
  group?: Group
  /** `new` has signed in and has no name yet; `failed` cannot be read. */
  session?: 'closed' | 'open' | 'new' | 'in' | 'failed'
  /** What the API refuses: `POST /v1/trips` and the like, with its code. */
  refuses?: Record<string, string>
  act?: (page: Page) => Promise<void>
  /** A page that waits, looked at after so many ms. */
  waits?: number
}
const press = (name: RegExp) => (page: Page) =>
  page.getByRole('button', { name }).first().click()

const signInWithEmail = async (page: Page) => {
  await page.getByLabel('Email', { exact: true }).fill('robin@example.com')
  await page.getByRole('button', { name: 'Continue with Email' }).click()
}

export const shots: Shot[] = [
  { name: 'home', path: '/' },
  { name: 'home-july', path: '/', act: press(/^July$/) },
  {
    name: 'home-all-places',
    path: '/',
    act: async (page) => {
      const more = page.getByRole('button', { name: /^Show all/ })
      if (await more.isVisible()) await more.click()
    },
  },
  { name: 'home-signed-in', path: '/', session: 'in' },
  { name: 'search', path: ask('live search') },
  {
    name: 'search-open',
    path: ask('live search'),
    act: press(/^(Read the passage|Show the whole passage)/),
  },
  { name: 'search-climate', path: ask('model away') },
  { name: 'search-some-weather', path: ask('some weather') },
  { name: 'search-one', path: ask('one place') },
  { name: 'search-unsupported', path: ask('too little held') },
  { name: 'search-daily-limit', path: ask('daily limit') },
  { name: 'search-visitor-limit', path: ask('visitor limit') },
  { name: 'search-long', path: ask(longQuestion) },
  {
    name: 'search-change',
    path: ask('model away'),
    act: press(/^Change question$/),
  },
  { name: 'nothing', path: ask('nothing found') },
  { name: 'misspelled', path: ask('Surfing in Portgual') },
  { name: 'too-vague', path: ask('somewhere nice') },
  { name: 'budget', path: ask('budget by search') },
  { name: 'written', path: '/answer?id=ans_climbing' },
  {
    name: 'written-source',
    path: '/answer?id=ans_climbing',
    act: (page) => page.locator('.ta-claim').first().click(),
  },
  { name: 'writing', path: ask('still writing') },
  { name: 'found', path: ask('found and waiting') },
  { name: 'found-declined', path: ask('found and declined') },
  { name: 'model-fails', path: ask('model fails') },
  { name: 'cut-off', path: ask('breaks after places') },
  { name: 'cut-off-early', path: ask('breaks early') },
  { name: 'waiting-1s', path: ask('still searching'), waits: 1000 },
  { name: 'waiting-4s', path: ask('still searching'), waits: 4000 },
  {
    name: 'found-misspelled',
    path: ask('found and misspelled'),
  },
  { name: 'failed-after', path: ask('fails after places') },
  { name: 'too-slow', path: ask('slow twice') },
  { name: 'search-away', path: ask('search away') },
  { name: 'rate-limited', path: ask('far too many') },
  { name: 'expired', path: '/answer?id=ans_old' },
  { name: 'expired-asked', path: `${ask('model away')}&id=ans_old` },
  ...['search', 'written'].map(
    (kind): Shot => ({
      name: `copied-${kind}`,
      path: kind === 'search' ? ask('model away') : '/answer?id=ans_climbing',
      act: async (page) => {
        const copy = page.getByRole('button', { name: 'Copy link' })
        if (await copy.isVisible()) await copy.click()
      },
    }),
  ),
  { name: 'place', path: '/place/tenerife' },
  {
    name: 'place-from-answer',
    path: '/place/hampi?answer=ans_climbing&month=2',
  },
  {
    name: 'place-from-search',
    path: '/place/hampi?answer=ans_searched&month=2',
  },
  { name: 'place-no-country', path: '/place/too-large' },
  { name: 'place-no-weather', path: '/place/no-weather' },
  ...['queued', 'limit', 'failed'].flatMap((state): Shot[] => [
    { name: `reason-place-${state}`, path: `/place/no-weather-${state}` },
    { name: `reason-some-${state}`, path: ask(`some weather ${state}`) },
    { name: `reason-none-${state}`, path: ask(`no weather ${state}`) },
    { name: `reason-written-${state}`, path: `/answer?id=ans_written_${state}` },
  ]),
  { name: 'place-unknown', path: '/place/atlantis' },
  { name: 'changes', path: '/changes' },
  {
    name: 'changes-bots',
    path: '/changes',
    act: (page) => page.getByText(/by a link-checking bot$/).first().click(),
  },
  { name: 'how', path: '/how-it-works' },
  { name: 'credits', path: '/credits' },
  { name: 'docs', path: '/docs', group: 'content' },
  { name: 'docs-second', path: '/docs/getting-started', group: 'content' },
  { name: 'docs-unknown', path: '/docs/nowhere', group: 'content' },
  { name: 'docs-error', path: '/docs/e2e-retry/look', group: 'content' },
  { name: 'legal', path: '/legal/privacy', group: 'content' },
  { name: 'sign-in-closed', path: '/auth', group: 'account' },
  { name: 'sign-in', path: '/auth', group: 'account', session: 'open' },
  {
    name: 'sign-in-password',
    path: '/auth/password',
    group: 'account',
    session: 'open',
  },
  { name: 'save-signed-out', path: '/answer?id=ans_lakes', session: 'open' },
  { name: 'save-signed-in', path: '/answer?id=ans_lakes', session: 'in' },
  {
    name: 'save-saved',
    path: '/answer?id=ans_lakes',
    session: 'in',
    act: press(/^Save trip$/),
  },
  {
    name: 'save-limit',
    path: '/answer?id=ans_lakes',
    session: 'in',
    refuses: { 'POST /v1/trips': 'trip_limit_reached' },
    act: press(/^Save trip$/),
  },
  {
    name: 'sign-in-to-save',
    path: '/auth?save=ans_lakes',
    group: 'account',
    session: 'open',
  },
  {
    name: 'sign-in-code',
    path: '/auth',
    group: 'account',
    session: 'open',
    act: signInWithEmail,
  },
  {
    name: 'onboarding',
    path: '/auth/onboarding',
    group: 'account',
    session: 'new',
  },
  {
    name: 'sign-in-error',
    path: '/auth/error',
    group: 'account',
    session: 'open',
  },
  {
    name: 'delete-account',
    path: '/app/settings',
    group: 'account',
    session: 'in',
    act: press(/^Delete account$/),
  },
  {
    name: 'home-signed-out',
    path: '/app/settings',
    session: 'in',
    act: async (page) => {
      await page.getByRole('button', { name: 'Sign out' }).click()
      await page.waitForTimeout(1500)
    },
  },
  {
    name: 'home-deleted',
    path: '/app/settings',
    session: 'in',
    act: async (page) => {
      await page.getByRole('button', { name: 'Delete account' }).click()
      await page.getByPlaceholder('DELETE').fill('DELETE')
      const action = page.getByRole('button', {
        name: 'Yes, delete my account',
      })
      // it had to be held once
      const box = (await action.boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.waitForTimeout(1500)
      await page.mouse.up()
      await page.waitForTimeout(1500)
    },
  },
  { name: 'trips', path: '/app/trips', session: 'in' },
  { name: 'trip', path: '/app/trips/trip-japan', session: 'in' },
  { name: 'trip-named', path: '/app/trips/trip-climbing', session: 'in' },
  {
    name: 'trips-removed',
    path: '/app/trips',
    session: 'in',
    act: press(/^Remove/),
  },
  { name: 'trips-signed-out', path: '/app/trips', session: 'open' },
  { name: 'trips-session-failed', path: '/app/trips', session: 'failed' },
  { name: 'account', path: '/app/settings', group: 'account', session: 'in' },
  {
    name: 'trip-rename',
    path: '/app/trips/trip-climbing',
    session: 'in',
    act: press(/^Rename/),
  },
  {
    name: 'account-name',
    path: '/app/settings',
    group: 'account',
    session: 'in',
    act: (page) => page.getByRole('button', { name: 'Change name' }).click(),
  },
  {
    name: 'account-key-new',
    path: '/app/settings?tab=api-credentials',
    group: 'account',
    session: 'in',
    act: press(/^Create API key$/),
  },
  {
    name: 'account-key-menu',
    path: '/app/settings?tab=api-credentials',
    group: 'account',
    session: 'in',
    act: press(/^Actions for/),
  },
  {
    name: 'account-key-select',
    path: '/app/settings?tab=api-credentials',
    group: 'account',
    session: 'in',
    act: async (page) => {
      await press(/^Show revoked and expired$/)(page)
      await page
        .getByRole('combobox', { name: 'Credential availability' })
        .click()
    },
  },
  ...['security', 'sessions', 'api-credentials'].map(
    (tab): Shot => ({
      name: `account-${tab}`,
      path: `/app/settings?tab=${tab}`,
      group: 'account',
      session: 'in',
    }),
  ),
]
const widths = [
  [390, 844],
  [768, 1024],
  [1440, 900],
] as const

/** What one page draws: its words, and the values its styles came to. */
const measure = () => {
  const counts = (values: Map<string, number>) => Object.fromEntries(values)
  const add = (to: Map<string, number>, value: string) =>
    to.set(value, (to.get(value) ?? 0) + 1)
  const sizes = new Map<string, number>()
  const weights = new Map<string, number>()
  const lines = new Map<string, number>()
  const radii = new Map<string, number>()
  const spaces = new Map<string, number>()
  const px = (value: string) => String(Math.round(parseFloat(value) * 10) / 10)
  let longest = 0
  let longestText = ''
  const small: string[] = []
  for (const element of document.body.querySelectorAll('*')) {
    if (
      element.closest('svg') &&
      element.tagName !== 'text' &&
      element.tagName !== 'svg'
    )
      continue
    const box = element.getBoundingClientRect()
    if (box.width <= 1 || box.height <= 1) continue
    const style = getComputedStyle(element)
    if (style.visibility === 'hidden' || style.clipPath !== 'none') continue
    if (element.closest('.sr, .sr-only, .ta-skip, next-route-announcer'))
      continue
    const name = `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}`
    if (style.borderRadius !== '0px')
      for (const corner of new Set(style.borderRadius.split(' ')))
        if (corner !== '0px') add(radii, corner)
    for (const side of [
      style.paddingTop,
      style.paddingBottom,
      style.paddingLeft,
      style.paddingRight,
      style.marginTop,
      style.marginBottom,
      style.rowGap,
      style.columnGap,
    ])
      if (parseFloat(side)) add(spaces, px(side))
    if (
      element.matches('a, button, input, select, textarea, summary') &&
      box.height < 43.5
    ) {
      const words = element.textContent?.trim().slice(0, 40)
      const inline =
        style.display === 'inline' &&
        (element.parentElement?.textContent?.trim().length ?? 0) >
          (element.textContent?.trim().length ?? 0) + 2
      if (!inline) small.push(`${Math.round(box.height)} ${name} ${words}`)
    }
    const texts = [...element.childNodes].filter(
      (node) => node.nodeType === 3 && node.textContent?.trim(),
    )
    if (texts.length === 0) continue
    add(sizes, px(style.fontSize))
    add(weights, style.fontWeight)
    add(
      lines,
      style.lineHeight === 'normal'
        ? 'normal'
        : (
            Math.round(
              (parseFloat(style.lineHeight) / parseFloat(style.fontSize)) * 100,
            ) / 100
          ).toFixed(2),
    )
    // the longest line of a paragraph, in characters
    if (
      element.matches('p, li, dd, blockquote, div') &&
      style.display !== 'inline' &&
      !element.closest('.ta-foot')
    ) {
      // words by the row they are drawn in
      const rows = new Map<number, number>()
      const range = document.createRange()
      const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      while (walk.nextNode())
        for (const word of walk.currentNode.textContent!.matchAll(/\S+\s*/g)) {
          range.setStart(walk.currentNode, word.index)
          range.setEnd(walk.currentNode, word.index + word[0].trimEnd().length)
          const drawn = range.getClientRects()[0]
          if (!drawn) continue
          const row = Math.round(drawn.bottom / 8)
          rows.set(row, (rows.get(row) ?? 0) + word[0].length)
        }
      const most = Math.max(0, ...rows.values()) - 1
      if (most > longest) {
        longest = most
        longestText = `${name}: ${element.textContent?.trim().slice(0, 50)}`
      }
    }
  }
  return {
    text: (document.body.innerText ?? '').replace(/\s+/g, ' ').trim(),
    height: document.documentElement.scrollHeight,
    over: document.documentElement.scrollWidth - window.innerWidth,
    sizes: counts(sizes),
    weights: counts(weights),
    lines: counts(lines),
    radii: counts(radii),
    spaces: counts(spaces),
    longest,
    longestText,
    small,
  }
}
type Look = ReturnType<typeof measure> & { group: Group }

const [first = '', second = '', third = ''] = process.argv.slice(2)
if (import.meta.main) {
  if (first === 'compare') await compare(second, third)
  else await look(first, second)
}

/** The browser tests' API, and the few writes a picture needs. */
export async function reply(
  route: Route,
  shot: Shot,
  trips: ApiTripSummary[],
): Promise<unknown> {
  const { session = 'closed', refuses = {} } = shot
  const request = route.request()
  const path = new URL(request.url()).pathname
  const send = (json: unknown, status = 200) =>
    route.fulfill({
      status,
      contentType: status < 400 ? 'application/json' : 'application/problem+json',
      body: json === undefined ? '' : JSON.stringify(json),
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type, x-csrf-token',
        'access-control-allow-methods': 'GET, POST, PATCH, DELETE',
      },
    })
  const problem = (status: number, code: string) =>
    send({ type: 'about:blank', title: code, status, code }, status)
  if (path === '/v1/session') {
    if (session === 'failed') return problem(503, 'internal_error')
    const base =
      session === 'in' || session === 'new' ? authenticatedSession : guestSession
    return send({
      ...base,
      requires_onboarding: session === 'new',
      public_config: {
        ...base.public_config,
        email_enabled: session !== 'closed',
      },
    })
  }
  if (path === '/v1/trips' && request.method() === 'GET')
    return send({ items: trips, next_cursor: null })
  const trip = apiTrip(path.replace('/v1/trips/', ''))
  if (trip && request.method() === 'GET')
    return send({
      ...trip,
      name: trips.find(({ id }) => id === trip.id)?.name ?? null,
    })
  if (path.startsWith('/v1/answers') || request.method() === 'GET')
    return (await fulfillAPIRequest(route)) || route.abort('failed')
  if (request.method() === 'OPTIONS') return send(undefined, 204)
  const code = refuses[`${request.method()} ${path}`]
  if (code) return problem(409, code)
  if (path === '/v1/auth/email-challenges')
    return send({
      status: 'sent',
      challenge_id: 'look',
      expires_at: new Date(Date.now() + 600_000).toISOString(),
    })
  if (path === '/v1/trips') {
    const { answer_id } = request.postDataJSON() as { answer_id: string }
    trips.unshift({ ...trips[0]!, id: 'trip-new', answer_id })
    return send(trips[0], 201)
  }
  // the session is over; one page has one shot of its own
  if (path === '/v1/auth/logout' || path === '/v1/account')
    shot.session = 'open'
  if (request.method() === 'DELETE' && path.startsWith('/v1/trips/'))
    trips.splice(0, 1)
  return send(undefined, 204)
}

/** Opens one state in a window of its own, on the sample data. */
export async function open(
  browser: Browser,
  shot: Shot,
  [width, height]: readonly [number, number],
  more: BrowserContextOptions = {},
) {
  const phone = width < 500
  // no reducedMotion here: with it Chromium draws a full-page picture with
  // the narrow window's sizes in it
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
    permissions: ['clipboard-write'],
    ...more,
  })
  const state = { ...shot }
  const [climbing, ...others] = apiTrips()
  const trips = [{ ...climbing!, name: 'Climbing with Sam' }, ...others]
  await context.route('http://127.0.0.1:8090/v1/**', (route) =>
    reply(route, state, trips),
  )
  const page = await context.newPage()
  await page.goto(origin + shot.path)
  await page.evaluate(() => document.fonts.ready)
  if (shot.waits) await page.waitForTimeout(shot.waits)
  else {
    await page
      .getByText(/^(Searching the travel guide|Still searching|Loading the answer)/)
      .first()
      .waitFor({ state: 'detached', timeout: 30_000 })
    await page.waitForTimeout(900)
  }
  if (shot.act) {
    await shot.act(page)
    await page.waitForTimeout(400)
  }
  return page
}

/** The page of the state `docs-error` fails from now on. */
export function failOneDocsPage() {
  return fetch('http://127.0.0.1:8090/__e2e/content-failures/look', {
    method: 'PUT',
  })
}

async function look(folder: string, some: string) {
  const parts = some.split(',')
  mkdirSync(folder, { recursive: true })
  const found: Record<string, Look> = {}
  await failOneDocsPage()
  const browser = await chromium.launch()
  for (const [width, height] of widths)
    for (const shot of shots.filter(({ name }) =>
      parts.some((part) => name.includes(part)),
    )) {
      const page = await open(browser, shot, [width, height])
      const key = `${shot.name}-${width}`
      const seen = await page.evaluate(measure)
      found[key] = { ...seen, group: shot.group ?? 'product' }
      if (seen.over > 0) console.log(`${key}: ${seen.over}px too wide`)
      await page.screenshot({
        path: `${folder}/${key}.png`,
        fullPage: shot.name !== 'written-source',
      })
      await page.context().close()
    }
  await browser.close()
  await Bun.write(`${folder}/look.json`, JSON.stringify(found))
  count(found)
}

function count(found: Record<string, Look>) {
  const list = (values: Iterable<string>) =>
    [...new Set(values)].sort((a, b) => parseFloat(a) - parseFloat(b))
  for (const group of ['product', 'account', 'content'] as const)
    for (const [width] of widths) {
      const of = Object.entries(found)
        .filter(([key, look]) => key.endsWith(`-${width}`) && look.group === group)
        .map(([, look]) => look)
      if (of.length === 0) continue
      console.log(`${group} ${width}`)
      for (const kind of ['sizes', 'weights', 'lines', 'radii', 'spaces'] as const) {
        const values = list(of.flatMap((look) => Object.keys(look[kind])))
        console.log(`  ${kind} ${values.length}: ${values.join(' ')}`)
      }
      const longest = of.toSorted((a, b) => b.longest - a.longest)[0]!
      console.log(`  longest line ${longest.longest} (${longest.longestText})`)
      const small = new Set(of.flatMap((look) => look.small))
      console.log(`  controls under 44 px: ${small.size}`)
    }
}

async function compare(before: string, after: string) {
  const [old, now] = (await Promise.all(
    [before, after].map((folder) => Bun.file(`${folder}/look.json`).json()),
  )) as [Record<string, Look>, Record<string, Look>]
  for (const key of Object.keys(now)) {
    const [a, b] = [old[key], now[key]!]
    if (!a) continue
    const raw = await Promise.all(
      [before, after].map((folder) =>
        sharp(`${folder}/${key}.png`)
          .removeAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true }),
      ),
    )
    const [x, y] = raw as [(typeof raw)[0], (typeof raw)[0]]
    const length = Math.min(x.data.length, y.data.length)
    let changed = 0
    for (let at = 0; at < length; at += 3)
      if (
        Math.abs(x.data[at]! - y.data[at]!) +
          Math.abs(x.data[at + 1]! - y.data[at + 1]!) +
          Math.abs(x.data[at + 2]! - y.data[at + 2]!) >
        30
      )
        changed++
    const words = a.text === b.text ? 'same words' : 'WORDS DIFFER'
    console.log(
      `${key}: ${a.height} -> ${b.height} px (${b.height - a.height}), ${((changed / (length / 3)) * 100).toFixed(1)}% of pixels, ${words}`,
    )
  }
  console.log('\nBEFORE')
  count(old)
  console.log('\nAFTER')
  count(now)
}
