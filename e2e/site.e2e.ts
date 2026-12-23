import { expect, test, type Page } from '@playwright/test'

import { expectNoDocumentOverflow } from './helpers'

const versions = ['1', '2', '3']
const question =
  'Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone'

// The product pages run on sample data and must not need the API.
test.beforeEach(async ({ page }) => {
  await page.route('**/v1/**', (route) => route.abort())
})

const openedPassage = (page: Page) =>
  page
    .locator('blockquote:visible')
    .filter({ hasText: 'the bolts tend to rust' })

for (const v of versions) {
  test(`direction ${v}: a typed question is answered and its sources open @phone`, async ({
    page,
  }) => {
    await page.goto(`/?v=${v}`)
    await page.getByLabel('Where do you want to go?').fill(question)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/q=climbing&state=streaming/)
    // places, weather and advisory stand before the writing is done
    await expect(page.getByText('Reading the travel guide')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Ton Sai', exact: true }).first(),
    ).toBeVisible()
    await expect(page.getByText('Not checked:')).toBeVisible({
      timeout: 15_000,
    })
    await page.getByRole('link', { name: /Bolts rust near the sea/ }).click()
    await expect(openedPassage(page)).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Open on Wikivoyage' }).last(),
    ).toHaveAttribute(
      'href',
      'https://en.wikivoyage.org/wiki/Ton_Sai#Rock_climbing',
    )
    await expectNoDocumentOverflow(page)
  })

  test(`direction ${v}: search-only shows quotes and says why @phone`, async ({
    page,
  }) => {
    await page.goto(`/answer?q=climbing&state=search-only&v=${v}`)
    await expect(
      page.getByText('Written answers are unavailable right now.'),
    ).toBeVisible()
    await expect(page.getByText('Ton Sai fits best.')).toHaveCount(0)
    await expect(
      page.getByRole('link', { name: /“Ton Sai offering as many routes/ }),
    ).toBeVisible()
    await expectNoDocumentOverflow(page)
  })

  test(`direction ${v}: a question without passages gets no guess @phone`, async ({
    page,
  }) => {
    await page.goto(`/answer?ask=Surfing+in+Tokelau%3F&v=${v}`)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Surfing in Tokelau?' }),
    ).toBeVisible()
    await expect(
      page.getByText('I don’t have good information on that.'),
    ).toBeVisible()
    await expectNoDocumentOverflow(page)
  })

  test(`direction ${v}: a place page shows its passages and credits @phone`, async ({
    page,
  }) => {
    await page.goto(`/place/hampi?v=${v}`)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hampi' }),
    ).toBeVisible()
    await expect(
      page.getByText('millions of boulders', { exact: false }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'CC BY-SA 4.0' }),
    ).toBeVisible()
    await expectNoDocumentOverflow(page)
  })

  test(`direction ${v}: fits every width`, async ({ page }) => {
    for (const width of [320, 600, 768, 1023, 1024, 1100, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      for (const path of ['/?', '/answer?q=climbing&', '/place/nikko?']) {
        await page.goto(`${path}v=${v}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectNoDocumentOverflow(page, `${path} at ${width}`)
      }
    }
  })
}

test('direction 2: a place and its pin are chosen together', async ({
  page,
}) => {
  await page.goto('/answer?q=climbing&v=2')
  const pin = page.locator('[data-pin="tenerife"]')
  await expect(pin).toBeVisible()
  await page.getByRole('button', { name: 'Show Tenerife on the map' }).click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-pin="hampi"]')).toBeHidden()
  await page.getByRole('button', { name: 'All places' }).click()
  await expect(page.locator('[data-pin="hampi"]')).toBeVisible()
  await page.locator('[data-pin="hampi"]').click()
  await expect(page.locator('[data-place="hampi"]')).toBeInViewport()
})

test('direction 3: choosing a month changes the question and the order', async ({
  page,
}) => {
  await page.goto('/answer?q=climbing&v=3')
  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'warm in March',
  )
  await expect(
    page.getByText('The answer was written for February.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Back to February' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'warm in February',
  )
  await page.goto('/?v=3')
  const first = page.locator('[data-place]').first()
  await expect(first).toHaveAttribute('data-place', 'hampi')
  // August, pressed on the year itself
  const strip = first.locator('.v3-strip')
  const box = (await strip.boundingBox())!
  await page.mouse.click(box.x + (box.width * 7.5) / 12, box.y + box.height / 2)
  await expect(
    page.getByRole('heading', { name: 'Warmest first in August' }),
  ).toBeVisible()
  await expect(first).not.toHaveAttribute('data-place', 'hampi')
})

test('an unknown address gets the site’s own 404', async ({ page }) => {
  const response = await page.goto('/nowhere')
  expect(response?.status()).toBe(404)
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible()
})
