import type { Page } from '@playwright/test'

import {
  appOrigin,
  authenticatedSession,
  expect,
  test,
} from './authenticated-app.fixture'
import {
  apiOrigin,
  bounds,
  choose,
  corsHeaders,
  expectNoDocumentOverflow,
  isPhone,
  openPage,
} from './helpers'

const headers = corsHeaders(appOrigin)

/** Every provider configured, one connected, and one other browser signed in. */
async function fillAccount(page: Page) {
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({
      headers,
      json: {
        ...authenticatedSession,
        public_config: {
          ...authenticatedSession.public_config,
          google_oauth_enabled: true,
          github_oauth_enabled: true,
        },
      },
    }),
  )
  await page.route(`${apiOrigin}/v1/account/sign-in-methods`, (route) =>
    route.fulfill({
      headers,
      json: {
        password: { enabled: true },
        email_code: { email: authenticatedSession.user.email },
        oauth_identities: [
          {
            id: 'identity-one',
            provider: 'google',
            provider_email: 'robin.park@example.com',
            connected_at: '2026-07-20T14:00:00Z',
          },
        ],
      },
    }),
  )
  const agent = 'AppleWebKit/605.1.15 (KHTML, like Gecko)'
  await page.route(`${apiOrigin}/v1/account/sessions`, (route) =>
    route.fulfill({
      headers,
      json: {
        items: [
          `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${agent} Version/19.0 Safari/605.1.15`,
          `Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) ${agent} Version/19.0 Mobile/15E148 Safari/604.1`,
        ].map((user_agent, i) => ({
          id: `session-${i}`,
          current: i === 0,
          status: 'active',
          user_agent,
          ip_address: `198.51.100.${i}`,
          created_at: '2026-07-20T14:00:00Z',
          last_seen_at: '2026-07-24T14:00:00Z',
          expires_at: '2026-08-20T14:00:00Z',
        })),
      },
    }),
  )
}

/**
 * Settings has one shape: its name over its value on the left, its control on
 * the right, centred on them, and the same room on every side.
 */
for (const [tab, count] of [
  ['account', 8],
  ['sessions', 2],
] as const)
  test(`${tab} settings stand on the same edges @phone`, async ({
    page,
  }, testInfo) => {
    await fillAccount(page)
    await openPage(page, `/app/settings?tab=${tab}`)
    const items = page.locator('.sitem')
    await expect(page.locator('.sitem .skel')).toHaveCount(0)
    await expect(items).toHaveCount(count)
    const edge = isPhone(testInfo) ? 14 : 18
    const found = await items.evaluateAll((elements) =>
      elements.map((element) => {
        const box = (node: Element) => node.getBoundingClientRect()
        const block = box(element.closest('.sitems')!)
        const what = box(element.querySelector('.sitem-what')!)
        const control = box(
          element.querySelector('.sitem-control')!.lastElementChild!,
        )
        return {
          name: element.querySelector('b')?.textContent,
          left: Math.round(what.left - block.left),
          right: Math.round(block.right - control.right),
          offCentre:
            (control.top + control.bottom - what.top - what.bottom) / 2,
          buttons: [...element.querySelectorAll('.btn')].map(
            (button) => box(button).height,
          ),
        }
      }),
    )
    for (const item of found) {
      expect(item.left, `${item.name}: left`).toBe(edge)
      expect(item.right, `${item.name}: right`).toBe(edge)
      expect(Math.abs(item.offCentre), `${item.name}: centre`).toBeLessThan(1)
    }
    expect(new Set(found.flatMap(({ buttons }) => buttons)).size).toBe(1)
    // nothing stands open on the page to be typed in
    await expect(
      page.locator('main input:visible, main textarea:visible'),
    ).toHaveCount(0)
    await expectNoDocumentOverflow(page)
  })

test('a session is named in words, with the browser’s own when pointed at', async ({
  page,
}, testInfo) => {
  await fillAccount(page)
  await openPage(page, '/app/settings?tab=sessions')
  const name = page.getByText('Safari on iPhone', { exact: true })
  await expect(page.getByText('Safari on Mac', { exact: true })).toBeVisible()
  await expect(page.getByText('Current session')).toHaveCount(1)
  if (isPhone(testInfo)) return
  await name.hover()
  await expect(page.getByRole('tooltip')).toContainText('CPU iPhone OS 19_0')
})

test('API keys stand on the same edges @phone', async ({ page }, testInfo) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  const block = await bounds(page.locator('#api'))
  const inside = isPhone(testInfo) ? 14 : 18
  const left = block.x + inside
  const right = block.x + block.width - inside
  const words = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const box = range.getBoundingClientRect()
        return { left: box.left, right: box.right }
      })
  for (const start of ['#api h3', '#api tbody b', '#api tbody code'])
    expect((await words(start)).left, start).toBeCloseTo(left, 0)
  expect((await words('#api .foot > span')).left).toBeCloseTo(left, 0)
  expect((await words('#api .foot .acts .btn')).right).toBeCloseTo(right, 0)
  // the menu's dots end on the edge, their hover block runs past it
  const dots = await page
    .getByRole('button', { name: 'Actions for Nightly sync worker' })
    .locator('circle')
    .evaluateAll((circles) =>
      Math.max(
        ...circles.map((circle) => circle.getBoundingClientRect().right),
      ),
    )
  expect(Math.abs(right - dots)).toBeLessThanOrEqual(1.5)
  if (!isPhone(testInfo)) {
    const create = await bounds(
      page.getByRole('button', { name: 'Create API key' }),
    )
    expect(create.x + create.width).toBeCloseTo(right, 0)
  }
})

for (const [address, id, section, now] of [
  ['?tab=profile', 'profile', 'Account', /\?tab=profile$/],
  ['?tab=security', 'email', 'Account', /\?tab=security$/],
  ['?tab=security#email', 'email', 'Account', /#email$/],
  [
    '?tab=security#sessions',
    'sessions',
    'Sessions',
    /\?tab=sessions#sessions$/,
  ],
  ['?tab=api-credentials#api', 'api', 'API keys', /#api$/],
  ['#avatar', 'avatar', 'Account', /settings#avatar$/],
  ['#sessions', 'sessions', 'Sessions', /\?tab=sessions#sessions$/],
] as const)
  test(`an old link to ${address} still lands on ${id}`, async ({ page }) => {
    await openPage(page, `/app/settings${address}`)
    await expect(page.locator(`#${id}`)).toBeVisible()
    await expect(page).toHaveURL(now)
    await expect(page.locator('.snav a[aria-current="page"]')).toHaveText(
      section,
    )
  })

test('a link to the last setting shows it, in a window too short for the section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 400 })
  await fillAccount(page)
  await page.goto('/app/settings?tab=security#danger')
  await expect(page.getByText('Not connected')).toBeAttached()
  await expect(page.locator('#danger')).toBeInViewport({ ratio: 1 })
})

test('under 1000px a select holds the sections, and Back returns @phone', async ({
  page,
}, testInfo) => {
  if (!isPhone(testInfo))
    await page.setViewportSize({ width: 900, height: 900 })
  await openPage(page, '/app/settings')
  await expect(
    page.getByRole('navigation', { name: 'Settings sections' }),
  ).toBeHidden()
  const select = page.getByRole('combobox', { name: 'Settings section' })
  await expect(select).toHaveText('Account')
  await choose(page, select, 'API keys')
  await expect(page).toHaveURL(/\?tab=api-credentials$/)
  await expect(page.locator('#api')).toBeVisible()
  await page.goBack()
  await expect(select).toHaveText('Account')
  await expect(page.locator('#profile')).toBeVisible()
})

test('a name is changed in a window that shows what went wrong and closes when it is saved', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(422)
  let refuse = true
  let calls = 0
  let release = () => {}
  let held = Promise.resolve()
  await page.route(`${apiOrigin}/v1/profile/name`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    calls++
    await held
    return refuse
      ? route.fulfill({
          status: 422,
          headers: { ...headers, 'content-type': 'application/problem+json' },
          body: JSON.stringify({
            type: 'about:blank',
            title: 'Invalid',
            status: 422,
            code: 'validation_failed',
            fields: { name: 'Choose another name.' },
          }),
        })
      : route.fulfill({
          headers,
          json: { ...authenticatedSession.profile, name: 'Robin P.' },
        })
  })
  await openPage(page, '/app/settings')
  await page.getByRole('button', { name: 'Change name' }).click()
  const dialog = page.getByRole('dialog', { name: 'Change name' })
  await dialog.getByLabel('Name').fill('Robin P.')
  await dialog.getByRole('button', { name: 'Save name' }).click()
  await expect(dialog.getByText('Choose another name.')).toBeVisible()
  refuse = false
  held = new Promise((resolve) => (release = resolve))
  await dialog.getByRole('button', { name: 'Save name' }).click()
  await expect(dialog.getByRole('button', { name: 'Saving...' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  release()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Name updated')).toBeVisible()
  await expect(page.locator('#profile')).toContainText('Robin P.')
  expect(calls).toBe(2)
  await expect(page.getByRole('button', { name: 'Change name' })).toBeFocused()
})

test('removing the avatar asks in a window of its own and gives the focus back', async ({
  page,
}) => {
  let calls = 0
  await page.route(`${apiOrigin}/v1/account/avatar*`, (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    calls++
    return route.fulfill({ headers, status: 204 })
  })
  await openPage(page, '/app/settings')
  const change = page.getByRole('button', { name: 'Change avatar' })
  await change.click()
  await page.getByRole('button', { name: 'Remove avatar' }).click()
  const question = page.getByRole('alertdialog', { name: 'Remove avatar' })
  await expect(question).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(question).toBeHidden()
  await expect(change).toBeFocused()
  expect(calls).toBe(0)
  await change.click()
  await page.getByRole('button', { name: 'Remove avatar' }).click()
  await question.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByText('Avatar removed')).toBeVisible()
  expect(calls).toBe(1)
})

test('an email changes once its code is entered, and the page says so until then', async ({
  page,
}, testInfo) => {
  const user = authenticatedSession.user
  const posted: unknown[] = []
  await page.route(
    `${apiOrigin}/v1/account/email-challenges**`,
    async (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      posted.push(route.request().postDataJSON())
      await route.fulfill({
        headers,
        json: /email-challenges$/.test(route.request().url())
          ? {
              challenge_id: 'challenge-one',
              expires_at: new Date(Date.now() + 600_000).toISOString(),
            }
          : { ...user, email: 'robin@example.net' },
      })
    },
  )
  await page.route(`${apiOrigin}/v1/account/email-challenges/**`, (route) =>
    route.fallback(),
  )
  await openPage(page, '/app/settings')
  await page.getByRole('button', { name: 'Change email' }).click()
  const dialog = page.getByRole('dialog', { name: 'Change email' })
  await dialog.getByLabel('New email').fill('robin@example.net')
  await dialog.getByRole('button', { name: 'Send email code' }).click()
  await expect(dialog.getByText('sent to robin@example.net')).toBeVisible()
  // closed before the code arrived: the page says what is waiting
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', { name: 'Confirm email' }),
  ).toBeFocused()
  await expect(page.locator('#email')).toContainText(
    `${user.email}, until you confirm robin@example.net`,
  )
  // another section and back: the code can still be entered
  const openSection = (name: string) =>
    isPhone(testInfo)
      ? choose(
          page,
          page.getByRole('combobox', { name: 'Settings section' }),
          name,
        )
      : page
          .getByRole('navigation', { name: 'Settings sections' })
          .getByRole('link', { name })
          .click()
  await openSection('Sessions')
  await expect(page.locator('#sessions')).toBeVisible()
  await openSection('Account')
  await page.getByRole('button', { name: 'Confirm email' }).click()
  await dialog.getByLabel('Email code').first().pressSequentially('ABCD2345')
  await expect(dialog).toBeHidden()
  await expect(page.locator('#email')).toContainText('robin@example.net')
  await expect(page.locator('#email')).not.toContainText('until')
  expect(posted).toEqual([{ email: 'robin@example.net' }, { code: 'ABCD2345' }])
})

test('a code can still be entered after the confirmation has run out', async ({
  page,
}) => {
  const verified = {
    verified: true,
    expires_at: new Date(Date.now() + 20_000).toISOString(),
  }
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({
      headers,
      json: { ...authenticatedSession, recent_auth: verified },
    }),
  )
  await page.route(`${apiOrigin}/v1/account/email-challenges`, (route) =>
    route.fulfill({
      headers,
      json: {
        challenge_id: 'challenge-1',
        expires_at: '2099-01-01T00:00:00Z',
      },
    }),
  )
  await openPage(page, '/app/settings')
  await page.getByRole('button', { name: 'Change email' }).click()
  await page.getByLabel('New email').fill('new@example.com')
  await page.getByRole('button', { name: 'Send email code' }).click()
  const code = page.getByRole('dialog', { name: 'Change email' })
  await expect(code.getByText('sent to new@example.com')).toBeVisible()
  await page.waitForTimeout(
    Math.max(0, Date.parse(verified.expires_at) - Date.now()) + 500,
  )
  await expect(code.getByText('sent to new@example.com')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Confirm email' }).click()
  await expect(code.getByText('sent to new@example.com')).toBeVisible()
  await expect(
    page.getByRole('dialog', { name: 'Confirm it is you' }),
  ).toHaveCount(0)
})

test('a change of email begun elsewhere says how to resume it', async ({
  page,
}) => {
  await page.route(`${apiOrigin}/v1/session`, (route) =>
    route.fulfill({
      headers,
      json: {
        ...authenticatedSession,
        user: {
          ...authenticatedSession.user,
          pending_email: 'robin@example.net',
        },
      },
    }),
  )
  await openPage(page, '/app/settings')
  await page.getByRole('button', { name: 'Confirm email' }).click()
  const dialog = page.getByRole('dialog', { name: 'Change email' })
  await expect(dialog).toContainText('Send a new code to robin@example.net')
  await expect(dialog.getByLabel('New email')).toHaveValue('robin@example.net')
})

test('the windows of API keys give the focus back, and a phone says when a key was made @phone', async ({
  page,
}, testInfo) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  const create = page.getByRole('button', { name: 'Create API key' })
  const menu = page.getByRole('button', {
    name: 'Actions for Nightly sync worker',
  })
  await create.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(create).toBeFocused()
  for (const [item, role] of [
    ['Edit API key', 'dialog'],
    ['Revoke key', 'alertdialog'],
  ] as const) {
    await menu.click()
    await page.getByRole('menuitem', { name: item }).click()
    await expect(page.getByRole(role)).toBeVisible()
    // faster than a hand: a menu still fading out takes the focus or the next press
    await expect(page.getByRole('menu', { includeHidden: true })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole(role)).toHaveCount(0)
    await expect(menu).toBeFocused()
  }
  await expect(page.getByText(/^Created /).first()).toBeVisible({
    visible: isPhone(testInfo),
  })
})

test('an account with a subscription is not deleted, and the window says where to cancel it', async ({
  page,
  allowResponseStatuses,
}) => {
  allowResponseStatuses(409)
  await page.route(`${apiOrigin}/v1/account`, (route) =>
    route.fulfill({
      status: 409,
      headers: { ...headers, 'content-type': 'application/problem+json' },
      body: JSON.stringify({
        type: 'about:blank',
        title: 'Blocked',
        status: 409,
        code: 'active_subscription',
      }),
    }),
  )
  await openPage(page, '/app/settings')
  await page.getByRole('button', { name: 'Delete account' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete account' })
  await dialog.getByPlaceholder('DELETE').fill('DELETE')
  const box = await bounds(dialog.getByRole('button', { name: /^Yes/ }))
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(dialog.getByRole('alert')).toContainText(
    'Cancel your paid subscription',
  )
  await page.mouse.up()
  await dialog.getByRole('link', { name: 'Open billing' }).click()
  await expect(page).toHaveURL(/\/app\/billing$/)
})

test('between a phone and a window with room for the list, the title, the select and the settings share one edge', async ({
  page,
}) => {
  for (const width of [900, 700])
    for (const [tab, first] of [
      ['account', '.sitem-what b'],
      ['api-credentials', '#api h3'],
    ]) {
      await page.setViewportSize({ width, height: 900 })
      await openPage(page, `/app/settings?tab=${tab}`)
      const at = `${tab} at ${width}px`
      const { x } = await bounds(page.locator('main h1'))
      const select = page.getByRole('combobox', { name: 'Settings section' })
      expect((await bounds(select)).x, at).toBeCloseTo(x, 0)
      expect((await bounds(page.locator(first).first())).x, at).toBeCloseTo(
        x,
        0,
      )
    }
})

test('a link to a section’s first setting keeps the page’s title in view', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 400 })
  await page.goto('/app/settings#profile')
  await expect(page.locator('#danger')).toBeAttached()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Settings' }),
  ).toBeInViewport({ ratio: 1 })
})

test('a menu opened as a window goes stays open', async ({ page }) => {
  await openPage(page, '/app/settings?tab=api-credentials')
  const menu = page.getByRole('button', {
    name: 'Actions for Nightly sync worker',
  })
  await menu.click()
  await page.getByRole('menuitem', { name: 'Revoke key' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await expect(page.getByRole('menu', { includeHidden: true })).toHaveCount(0)
  await page.evaluate(async () => {
    const cancel = [
      ...document.querySelectorAll<HTMLElement>('[role="alertdialog"] button'),
    ].find((button) => button.textContent === 'Cancel')!
    cancel.click()
    // the window is gone, and its focus is not given back yet
    while (cancel.isConnected) await Promise.resolve()
    const trigger = document.querySelector<HTMLElement>(
      '[aria-label="Actions for Nightly sync worker"]',
    )!
    trigger.focus()
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    )
  })
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await page.waitForTimeout(300)
  await expect(page.getByRole('menuitem', { name: 'Revoke key' })).toBeVisible()
})

test('opens a menu again while it is still fading out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openPage(page, '/app/settings?tab=api-credentials')
  // long enough to press during it
  await page.addStyleTag({
    content: '.menu[data-state="closed"] { animation-duration: 5s !important }',
  })
  const actions = page.getByRole('button', {
    name: 'Actions for Nightly sync worker',
  })
  const menu = page.locator('.menu')
  await actions.click()
  await expect(menu).toHaveAttribute('data-state', 'open')
  await actions.click()
  await expect(menu).toHaveAttribute('data-state', 'closed')
  await actions.click()
  await expect(menu).toHaveAttribute('data-state', 'open')
  await expect(actions).toHaveAttribute('aria-expanded', 'true')
})
