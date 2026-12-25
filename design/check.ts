/**
 * Looks for what a reader with other needs would stumble over, on every page
 * and state of `look.ts`: axe on a phone, at 1440 and with motion reduced; and
 * sideways scroll at 320 px, with text at 200% and with WCAG's text spacing.
 *
 *   bun design/check.ts [name,name]
 *
 * Needs the same two servers as `look.ts`. Chromium only.
 */
import AxeBuilder from '@axe-core/playwright'
import { chromium, type Page } from '@playwright/test'

import { failOneDocsPage, open, shots } from './look'

const some = (process.argv[2] ?? '').split(',')
await failOneDocsPage()
const browser = await chromium.launch()
let found = 0
const say = (words: string) => {
  found++
  console.log(words)
}

/** What stands past the right edge, and how far the page scrolls to it. */
const outside = (page: Page) =>
  page.evaluate(() => {
    const by =
      document.documentElement.scrollWidth - document.documentElement.clientWidth
    if (by <= 1) return
    const parts = [...document.querySelectorAll<HTMLElement>('body *')].filter(
      (part) =>
        part.getBoundingClientRect().right >
          document.documentElement.clientWidth + 1 &&
        part.checkVisibility(),
    )
    const last = parts.at(-1)
    return `${by} px, to ${last?.tagName.toLowerCase()}.${last?.className} "${last?.textContent?.trim().slice(0, 30)}"`
  })

const readings: [string, (page: Page) => Promise<unknown>][] = [
  ['as it is', async () => {}],
  [
    'text at 200%',
    (page) => page.addStyleTag({ content: 'html { font-size: 200% !important }' }),
  ],
  [
    'text spacing',
    (page) =>
      page.addStyleTag({
        content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
          word-spacing: 0.16em !important } p { margin-bottom: 2em !important }`,
      }),
  ],
]

for (const shot of shots.filter(({ name }) =>
  some.some((part) => name.includes(part)),
)) {
  for (const [size, more] of [
    [[390, 844], {}],
    [[1440, 900], {}],
    [[390, 844], { reducedMotion: 'reduce' }],
  ] as const) {
    const page = await open(browser, shot, size, more)
    const axe = new AxeBuilder({ page })
    // an open menu belongs to its button, and is no part of the page's regions
    if (await page.locator('[role="menu"], [role="listbox"]').count())
      axe.disableRules('region')
    const { violations } = await axe.analyze()
    for (const { id, nodes } of violations)
      say(
        `${shot.name} ${size[0]}: ${id}, ${nodes.length} times: ${nodes[0]?.target.join(' ')}`,
      )
    await page.context().close()
  }
  const page = await open(browser, shot, [320, 700])
  for (const [name, change] of readings) {
    const style = await change(page)
    const wide = await outside(page)
    if (wide) say(`${shot.name} 320, ${name}: ${wide}`)
    if (style) await (style as { evaluate: (f: (node: Element) => void) => Promise<void> }).evaluate((node) => node.remove())
  }
  await page.context().close()
}
await browser.close()
console.log(found ? `${found} to look at` : 'nothing found')
