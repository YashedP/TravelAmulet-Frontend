import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { verifyBrowserSecurity } from './verify-browser-security'

const fixtureRoots: string[] = []

afterEach(async () => {
  await Promise.all(
    fixtureRoots
      .splice(0)
      .map((root) => rm(root, { force: true, recursive: true })),
  )
})

describe('verifyBrowserSecurity', () => {
  test.each([
    ['localStorage', 'window.localStorage.setItem("session", "secret")'],
    ['sessionStorage', 'window.sessionStorage.setItem("session", "secret")'],
    [
      'browser bearer credentials',
      'fetch("/v1/goals", { headers: { Authorization: `Bearer ${token}` } })',
    ],
    ['query persistence', 'const provider = PersistQueryClientProvider'],
    ['auth token cookie reads', 'document.cookie.includes("refresh_token=")'],
    ['prefixed auth token cookie names', 'const name = "__Host-access_token"'],
  ])('rejects forbidden %s usage', async (_name, source) => {
    const root = await fixture({
      'src/components/example.tsx': source,
    })

    expect(await verifyBrowserSecurity(root)).toHaveLength(1)
  })

  test('allows reviewed return-intent storage and explanatory API copy', async () => {
    const root = await fixture({
      'src/lib/auth/recent-auth-return-intent.ts':
        'window.sessionStorage.setItem("return", "settings")',
      'src/components/settings/api-credentials-card.tsx':
        'const copy = "Authorization: Bearer &lt;secret&gt;"',
    })

    expect(await verifyBrowserSecurity(root)).toEqual([])
  })

  test('rejects authenticated query persistence dependencies', async () => {
    const root = await fixture(
      {},
      {
        dependencies: {
          '@tanstack/react-query-persist-client': '5.0.0',
        },
      },
    )

    expect(await verifyBrowserSecurity(root)).toEqual([
      expect.objectContaining({ rule: 'query-persistence-package' }),
    ])
  })
})

async function fixture(
  files: Record<string, string>,
  packageJson: Record<string, unknown> = {},
) {
  const root = await mkdtemp(resolve(tmpdir(), 'browser-security-'))
  fixtureRoots.push(root)
  await mkdir(resolve(root, 'src'), { recursive: true })
  await writeFile(
    resolve(root, 'package.json'),
    JSON.stringify(packageJson),
    'utf8',
  )

  await Promise.all(
    Object.entries(files).map(async ([path, contents]) => {
      const target = resolve(root, path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, contents, 'utf8')
    }),
  )

  return root
}
