/**
 * Records what moves, on the sample data, and measures what the page shifts by
 * itself while an answer arrives slowly. Needs what look.ts needs, and ffmpeg.
 *
 *   bun design/motion.ts <folder> <suffix>   a video and a strip of frames each
 *   bun design/motion.ts shift               the sum of all layout shifts
 */
import { mkdirSync, renameSync } from 'node:fs'

import { chromium, type Page } from '@playwright/test'
import { $ } from 'bun'

import { apiTrips } from '../src/fixtures/travel/api-example'
import { origin, reply, type Shot } from './look'

const ask = (q: string) => `/answer?${new URLSearchParams({ q })}`
const widths = [
  [390, 844],
  [1440, 900],
] as const
const button = (page: Page, name: RegExp) =>
  page.getByRole('button', { name }).first()

/** Each action is one motion, and its frames make one row of the strip. */
type Clip = Omit<Shot, 'act'> & { acts: ((page: Page) => Promise<unknown>)[] }
const clips: Clip[] = [
  {
    name: 'source',
    path: '/answer?id=ans_climbing',
    acts: [
      (page) => page.locator('.ta-find .ta-claim:visible').first().click(),
      (page) => page.keyboard.press('Escape'),
    ],
  },
  { name: 'month', path: '/', acts: [(page) => button(page, /^July$/).click()] },
  {
    name: 'refine',
    path: ask('found and dropped'),
    acts: [(page) =>
        page.waitForFunction(() =>
          document.querySelector('[data-place] h2')?.textContent?.match(/^\d/),
        )],
  },
  {
    name: 'trip-removed',
    path: '/app/trips',
    session: 'in',
    acts: [
      (page) => button(page, /^Remove/).click(),
      (page) => button(page, /^Undo/).click(),
    ],
  },
  {
    name: 'menu',
    path: '/app/settings?tab=api-credentials',
    session: 'in',
    acts: [
      (page) => button(page, /^Actions for/).click(),
      (page) => page.getByRole('menuitem').last().click(),
      (page) => page.keyboard.press('Escape'),
    ],
  },
]

const browser = await chromium.launch()
const open = async (
  shot: Shot | Clip,
  [width, height]: readonly [number, number],
  recordTo?: string,
) => {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: width < 500,
    hasTouch: width < 500,
    ...(recordTo && {
      recordVideo: { dir: recordTo, size: { width, height } },
    }),
  })
  const trips = apiTrips()
  await context.route('http://127.0.0.1:8090/v1/**', (route) =>
    reply(route, shot, trips),
  )
  return context
}

if (process.argv[2] === 'shift') {
  for (const size of widths)
    for (const [name, headers] of [
      ['climbing', { 'x-pace': '150' }],
      ['found and ordered', { 'x-pace': '80', 'x-choosing': '1500' }],
      ['found and dropped', { 'x-pace': '80', 'x-choosing': '1500' }],
      ['found and new', { 'x-pace': '80', 'x-choosing': '1500' }],
      ['live search', { 'x-pace': '500' }],
    ] as const) {
      const context = await open({ name, path: '' }, size)
      const page = await context.newPage()
      await page.route('**/v1/answers', (route) =>
        route.continue({
          headers: { ...route.request().headers(), ...headers },
        }),
      )
      page.on('console', (line) => console.log(`  ${line.text()}`))
      await page.addInitScript(() => {
        const seen: number[] = []
        Object.assign(window, { seen })
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as unknown as {
              value: number
              sources: { node: Element | null }[]
            }
            seen.push(shift.value)
            console.log(
              Math.round(entry.startTime),
              shift.value.toFixed(4),
              shift.sources
                .map(({ node }) => node?.className || node?.nodeName)
                .join(', '),
            )
          }
        }).observe({ type: 'layout-shift', buffered: true })
      })
      await page.goto(origin + ask(name))
      await page.waitForURL(/id=/, { timeout: 60_000 })
      await page.waitForTimeout(900)
      const seen = await page.evaluate(
        () => (window as unknown as { seen: number[] }).seen,
      )
      const sum = seen.reduce((all, value) => all + value, 0)
      console.log(`${size[0]} ${name}: ${sum.toFixed(4)}`)
      await context.close()
    }
} else {
  const [folder = '', suffix = ''] = process.argv.slice(2)
  mkdirSync(folder, { recursive: true })
  for (const size of widths)
    for (const clip of clips) {
      const context = await open(clip, size, folder)
      const page = await context.newPage()
      const start = Date.now()
      await page.route('**/v1/answers', (route) =>
        route.continue({
          headers: { ...route.request().headers(), 'x-choosing': '2500' },
        }),
      )
      await page.goto(origin + clip.path)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(1200)
      const at: number[] = []
      for (const act of clip.acts) {
        await act(page)
        at.push((Date.now() - start) / 1000 - 0.1)
        await page.waitForTimeout(1300)
      }
      await context.close()
      const name = `${folder}/${clip.name}-${size[0]}-${suffix}`
      renameSync(await page.video()!.path(), `${name}.webm`)
      for (const [index, time] of at.entries())
        await $`ffmpeg -loglevel error -y -ss ${time} -t 0.64 -i ${name}.webm -vf fps=12.5,scale=${size[0] < 500 ? 195 : 480}:-1,tile=8x1 -frames:v 1 ${name}-${index + 1}.png`
    }
}
await browser.close()
