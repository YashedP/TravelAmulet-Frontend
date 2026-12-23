/**
 * Captures every screen of every direction, phone and desktop, with Chromium.
 *   bun run build:verify && bunx next start -p 3100
 *   bun design/round-1/capture.ts [direction] [name part]
 */
import { chromium, type Page } from '@playwright/test'

const origin = process.env.ORIGIN ?? 'http://127.0.0.1:3100'
const [only, part = ''] = process.argv.slice(2)

type Shot = { name: string; path: string; at?: number }

const shots: Shot[] = [
  { name: 'home', path: '/?' },
  { name: 'answer', path: '/answer?q=climbing&' },
  // cut while the answer is being written
  { name: 'answer-streaming', path: '/answer?q=climbing&state=streaming&', at: 3600 },
  { name: 'answer-search-only', path: '/answer?q=climbing&state=search-only&' },
  { name: 'answer-lakes', path: '/answer?q=lakes&' },
  { name: 'answer-japan', path: '/answer?q=japan&' },
  {
    name: 'no-information',
    path: '/answer?ask=Which+town+in+Tokelau+has+the+best+indoor+climbing+gym%3F&',
  },
  { name: 'place', path: '/place/ton-sai?q=climbing&' },
]

const sizes = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]

/** The one crafted interaction of each direction, caught during and after. */
const interactions: Record<string, (page: Page) => Promise<void>> = {
  '1': (page) =>
    page.getByText('A gear package with rope', { exact: false }).click(),
  '2': (page) =>
    page.getByRole('button', { name: 'Show Tenerife on the map' }).click(),
  '3': (page) => page.locator('.v3-month button:visible').last().click(),
}

const browser = await chromium.launch()
let wide = 0
for (const version of only ? [only] : ['1', '2', '3']) {
  for (const size of sizes) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: size.name === 'phone' ? 2 : 1,
      isMobile: size.name === 'phone',
      hasTouch: size.name === 'phone',
    })
    // the mocks have no backend: answer the session check as a guest would see
    await context.route('**/v1/**', (route) => route.abort())
    for (const shot of shots.filter((item) => item.name.includes(part))) {
      const page = await context.newPage()
      await page.goto(`${origin}${shot.path}v=${version}`)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(shot.at ?? 2600)
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      if (over > 0) {
        wide++
        console.log(`v${version} ${shot.name} ${size.name}: ${over}px too wide`)
      }
      const file = `v${version}-${shot.name}-${size.name}`
      await page.screenshot({ path: `design/round-1/${file}.png` })
      if (!shot.at)
        await page.screenshot({
          path: `design/round-1/${file}-full.png`,
          fullPage: true,
        })
      await page.close()
    }
    if (!part || 'interaction'.includes(part)) {
      const page = await context.newPage()
      await page.goto(`${origin}/answer?q=climbing&v=${version}`)
      await page.waitForTimeout(1500)
      await interactions[version]?.(page)
      const file = `design/round-1/v${version}-interaction-${size.name}`
      await page.waitForTimeout(version === '2' ? 520 : 200)
      await page.screenshot({ path: `${file}-during.png` })
      await page.waitForTimeout(2600)
      await page.screenshot({ path: `${file}-after.png` })
      await page.close()
    }
    await context.close()
  }
}
await browser.close()
if (wide) process.exitCode = 1
