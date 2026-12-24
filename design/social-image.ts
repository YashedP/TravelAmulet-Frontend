/**
 * Draws the picture that a shared link shows, from the running site's own
 * fonts, styles and climate numbers:
 *
 *   ORIGIN=https://travelamulet.yashjani.com bun design/social-image.ts
 */
import { chromium } from '@playwright/test'

const origin = process.env.ORIGIN ?? 'https://travelamulet.yashjani.com'
const cities = ['Bangkok', 'Cape Town', 'Lisbon', 'Tokyo', 'Reykjavík']

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.goto(origin, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.evaluate((names) => {
  const rows = [...document.querySelectorAll('.ta-year li')]
  const picture = document.createElement('div')
  picture.className = 'ta'
  picture.innerHTML = `
    <style>
      html { scrollbar-gutter: auto }
      .picture { width: 1200px; height: 630px; padding: 56px 64px; display: flex;
        flex-direction: column; justify-content: space-between }
      .picture .ta-brand { font-size: 32px }
      .picture h1 { font: 700 70px/1.02 var(--ta-head); letter-spacing: -.035em }
      .picture p { font-size: 18px }
      .picture ol { display: grid; gap: 8px; margin-block: 10px }
      .picture li { display: grid; grid-template-columns: 170px 1fr; align-items: center;
        font-size: 24px; font-weight: 600 }
      .picture .ta-cell { padding: 7px 0 8px; font-size: 13px }
      .picture .ta-cell b { font-size: 21px }
      .picture .ta-frame { display: none }
    </style>
    <div class="picture">
      <div class="ta-brand">TravelAmulet</div>
      <h1>Ask in plain English where to go.</h1>
      <div><p>Usual daytime high, °F</p><ol></ol>
      <p>Weather by Open-Meteo.com, CC BY 4.0</p></div>
    </div>`
  const list = picture.querySelector('ol')!
  for (const name of names) {
    const row = rows.find((item) => item.textContent?.includes(name))
    if (!row) throw new Error(`${name} is not on the home page`)
    const item = document.createElement('li')
    item.append(name, row.querySelector('.ta-strip')!.cloneNode(true))
    list.append(item)
  }
  document.body.replaceChildren(picture)
}, cities)
await page.screenshot({ path: 'src/app/opengraph-image.png' })
await browser.close()
