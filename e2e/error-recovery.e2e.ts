import { randomUUID } from 'node:crypto'

import { appOrigin, expect, test } from './authenticated-app.fixture'
import { apiOrigin } from './helpers'

// Next intentionally reports the caught server error to the browser console.
// All other console errors and all unrelated network requests remain checked.
test.use({
  expected_browser_errors: [
    'Minified React error #441; visit https://react.dev/errors/441 for the full message or use the non-minified dev environment for full errors and additional helpful warnings.',
  ],
})

test('retries a failed documentation request and renders the recovered page', async ({
  page,
  request,
}) => {
  const token = randomUUID()
  const control = `${apiOrigin}/__e2e/content-failures/${token}`
  const path = `/docs/e2e-retry/${token}`
  // Content fetches happen on the Next server; the local API fixture controls
  // only this page's response, while browser session requests stay page-mocked.
  await request.put(control)
  try {
    await page.goto(`${path}/start`)
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Introduction',
        exact: true,
      }),
    ).toBeVisible()
    await page
      .getByRole('navigation', { name: 'Documentation pagination' })
      .getByRole('link', { name: 'Next Getting Started', exact: true })
      .click()
    const retry = page.getByRole('button', { name: 'Try again', exact: true })
    await expect(retry).toBeVisible()
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Getting Started',
        exact: true,
      }),
    ).toHaveCount(0)
    await request.delete(control)
    await retry.click()
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Getting Started',
        exact: true,
      }),
    ).toBeVisible()
    await expect(retry).toHaveCount(0)
    await expect(page).toHaveURL(`${appOrigin}${path}`)
  } finally {
    await request.delete(control)
  }
})
