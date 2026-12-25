import { expect, test } from './authenticated-app.fixture'
import { expectNoDocumentOverflow } from './helpers'

test('home says what is live, and leads to how it works and the credits @phone', async ({
  page,
}) => {
  await page.goto('/')
  await expect(
    page.getByText('Written answers are not switched on'),
  ).toBeVisible()
  await page.locator('main').getByRole('link', { name: 'How it works' }).click()
  await expect(page).toHaveURL(/\/how-it-works$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'How it works' }),
  ).toBeVisible()
  await expectNoDocumentOverflow(page, '/how-it-works')
  await page.locator('main').getByRole('link', { name: 'Credits' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Credits' }),
  ).toBeVisible()
  await expectNoDocumentOverflow(page, '/credits')
})

test('a shared link has a picture that exists', async ({ page, request }) => {
  for (const path of ['/', '/how-it-works', '/place/hampi', '/legal/privacy']) {
    await page.goto(path)
    const picture = await page
      .locator('meta[property="og:image"]')
      .first()
      .getAttribute('content')
    const reply = await request.get(new URL(picture!).pathname)
    expect(reply.headers()['content-type'], path).toBe('image/png')
  }
})

test('two fonts are loaded, and more only for the letters that need them', async ({
  page,
}) => {
  const fonts = new Set<string>()
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fonts.add(request.url())
  })
  await page.goto('/how-it-works')
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  expect(fonts.size).toBe(2)
  await page.evaluate(() => {
    document.querySelector('h1')!.textContent = 'Łódź, Kyōto'
  })
  await expect.poll(() => fonts.size).toBe(3)
})

test('the sitemap names the featured places', async ({ request }) => {
  const map = await (await request.get('/sitemap.xml')).text()
  expect(map).toContain('/how-it-works</loc>')
  expect(map.match(/\/place\/[a-z-]+<\/loc>/g)?.length).toBeGreaterThan(5)
})
