import { readdir, readFile } from 'node:fs/promises'
import { extname, relative, resolve } from 'node:path'

const sourceExtensions = new Set(['.js', '.jsx', '.ts', '.tsx'])
const sessionStorageAllowlist = new Set([
  'src/lib/auth/recent-auth-return-intent.ts',
  'src/lib/auth/save-marker.ts',
])
const persistencePackages = [
  '@tanstack/query-async-storage-persister',
  '@tanstack/query-persist-client-core',
  '@tanstack/react-query-persist-client',
]

type SecurityRule = {
  id: string
  pattern: RegExp
  message: string
  allowedFiles?: Set<string>
  allowLine?: (file: string, line: string) => boolean
}

export type BrowserSecurityViolation = {
  file: string
  line: number
  rule: string
  message: string
}

const sourceRules: SecurityRule[] = [
  {
    id: 'local-storage',
    pattern: /\blocalStorage\b/,
    message: 'Do not persist application data in localStorage.',
  },
  {
    id: 'session-storage',
    pattern: /\bsessionStorage\b/,
    message:
      'sessionStorage is reserved for the reviewed return intents and the save marker.',
    allowedFiles: sessionStorageAllowlist,
  },
  {
    id: 'query-persistence',
    pattern:
      /\b(?:persistQueryClient|PersistQueryClientProvider|createAsyncStoragePersister|createSyncStoragePersister)\b/,
    message: 'Authenticated query persistence is not permitted in the browser.',
  },
  {
    id: 'browser-bearer-token',
    pattern: /\b(?:Authorization|Bearer|JWT|jwt)\b/,
    message:
      'Browser authentication uses backend-set HttpOnly cookies; frontend code must not handle bearer or JWT credentials.',
    allowLine: (file, line) =>
      file === 'src/components/settings/api-credentials-card.tsx' &&
      line.includes('Authorization: Bearer &lt;secret&gt;'),
  },
  {
    id: 'auth-token-cookie',
    pattern: /\b(?:access_token|refresh_token)\b/,
    message:
      'Access and refresh tokens are HttpOnly cookies owned by the backend; frontend code must not reference them.',
  },
]

export async function verifyBrowserSecurity(root: string) {
  const absoluteRoot = resolve(root)
  const sourceRoot = resolve(absoluteRoot, 'src')
  const violations: BrowserSecurityViolation[] = []

  for (const file of await sourceFiles(sourceRoot)) {
    const projectPath = normalizePath(relative(absoluteRoot, file))
    const contents = await readFile(file, 'utf8')

    sourceRules.forEach((rule) => {
      if (rule.allowedFiles?.has(projectPath)) {
        return
      }

      contents.split(/\r?\n/).forEach((line, index) => {
        if (rule.pattern.test(line) && !rule.allowLine?.(projectPath, line)) {
          violations.push({
            file: projectPath,
            line: index + 1,
            rule: rule.id,
            message: rule.message,
          })
        }
      })
    })
  }

  const packageJson = JSON.parse(
    await readFile(resolve(absoluteRoot, 'package.json'), 'utf8'),
  ) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const installedPackages = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  }

  persistencePackages.forEach((packageName) => {
    if (installedPackages[packageName]) {
      violations.push({
        file: 'package.json',
        line: 1,
        rule: 'query-persistence-package',
        message: `${packageName} can persist authenticated query data in the browser.`,
      })
    }
  })

  return violations
}

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = resolve(directory, entry.name)

      if (entry.isDirectory()) {
        return sourceFiles(path)
      }

      return sourceExtensions.has(extname(entry.name)) &&
        !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(entry.name)
        ? [path]
        : []
    }),
  )

  return files.flat()
}

function normalizePath(path: string) {
  return path.replaceAll('\\', '/')
}

if (import.meta.main) {
  const violations = await verifyBrowserSecurity(process.cwd())

  if (violations.length > 0) {
    violations.forEach((violation) => {
      console.error(
        `${violation.file}:${violation.line} [${violation.rule}] ${violation.message}`,
      )
    })
    process.exit(1)
  }

  console.log('Browser security and storage verification passed.')
}
