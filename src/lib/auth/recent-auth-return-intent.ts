import type { OAuthProvider } from '@/lib/api/types'

const authReturnIntentKey = 'travelamulet_auth_return'
const authReturnIntentKind = 'auth_return'
const authReturnIntentTTL = 30 * 60_000
const recentAuthReturnIntentKey = 'travelamulet_recent_auth_return'
const recentAuthReturnIntentKind = 'recent_auth_return'
const recentAuthReturnIntentTTL = 10 * 60_000

export type RecentAuthReturnSurface = 'profile' | 'security' | 'api_credentials'
export type AuthReturnFlow = 'oauth_connect'
export type AuthReturnSurface = RecentAuthReturnSurface

export type AuthReturnIntent = {
  kind: typeof authReturnIntentKind
  user_id: string
  flow: AuthReturnFlow
  return_path: string
  surface: AuthReturnSurface
  expires_at: number
}

export type RecentAuthReturnIntent = {
  kind: typeof recentAuthReturnIntentKind
  user_id: string
  provider?: OAuthProvider
  return_path: string
  surface: RecentAuthReturnSurface
  expires_at: number
}

export function writeAuthReturnIntent(input: {
  userId: string
  flow: AuthReturnFlow
  returnPath: string
  surface: AuthReturnSurface
}) {
  if (!canUseSessionStorage() || !isAllowedAuthReturnPath(input.returnPath)) {
    return
  }

  const intent: AuthReturnIntent = {
    kind: authReturnIntentKind,
    user_id: input.userId,
    flow: input.flow,
    return_path: input.returnPath,
    surface: input.surface,
    expires_at: Date.now() + authReturnIntentTTL,
  }

  try {
    window.sessionStorage.setItem(authReturnIntentKey, JSON.stringify(intent))
  } catch {
    // If storage is unavailable, auth still works; only context restoration is lost.
  }
}

export function readAuthReturnIntent(userId: string | undefined) {
  const intent = readStoredAuthIntent()

  if (!intent) {
    return undefined
  }

  if (!userId || intent.user_id !== userId || intent.expires_at <= Date.now()) {
    clearAuthReturnIntent()
    return undefined
  }

  return intent
}

export function consumeAuthReturnIntent(userId: string | undefined) {
  const intent = readAuthReturnIntent(userId)

  if (intent) {
    clearAuthReturnIntent()
  }

  return intent
}

export function clearAuthReturnIntent() {
  if (!canUseSessionStorage()) {
    return
  }

  try {
    window.sessionStorage.removeItem(authReturnIntentKey)
  } catch {
    // Ignore storage failures.
  }
}

export function writeRecentAuthReturnIntent(input: {
  userId: string
  provider?: OAuthProvider
  returnPath: string
  surface: RecentAuthReturnSurface
}) {
  if (
    !canUseSessionStorage() ||
    !isAllowedRecentAuthReturnPath(input.returnPath)
  ) {
    return
  }

  const intent: RecentAuthReturnIntent = {
    kind: recentAuthReturnIntentKind,
    user_id: input.userId,
    provider: input.provider,
    return_path: input.returnPath,
    surface: input.surface,
    expires_at: Date.now() + recentAuthReturnIntentTTL,
  }

  try {
    window.sessionStorage.setItem(
      recentAuthReturnIntentKey,
      JSON.stringify(intent),
    )
  } catch {
    // If storage is unavailable, OAuth still works; only context restoration is lost.
  }
}

export function readRecentAuthReturnIntent(userId: string | undefined) {
  const intent = readStoredIntent()

  if (!intent) {
    return undefined
  }

  if (!userId || intent.user_id !== userId || intent.expires_at <= Date.now()) {
    clearRecentAuthReturnIntent()
    return undefined
  }

  return intent
}

export function consumeRecentAuthReturnIntent(userId: string | undefined) {
  const intent = readRecentAuthReturnIntent(userId)

  if (intent) {
    clearRecentAuthReturnIntent()
  }

  return intent
}

export function clearRecentAuthReturnIntent() {
  if (!canUseSessionStorage()) {
    return
  }

  try {
    window.sessionStorage.removeItem(recentAuthReturnIntentKey)
  } catch {
    // Ignore storage failures.
  }
}

function readStoredIntent() {
  if (!canUseSessionStorage()) {
    return undefined
  }

  try {
    return parseRecentAuthReturnIntent(
      window.sessionStorage.getItem(recentAuthReturnIntentKey),
    )
  } catch {
    clearRecentAuthReturnIntent()
    return undefined
  }
}

function readStoredAuthIntent() {
  if (!canUseSessionStorage()) {
    return undefined
  }

  try {
    return parseAuthReturnIntent(
      window.sessionStorage.getItem(authReturnIntentKey),
    )
  } catch {
    clearAuthReturnIntent()
    return undefined
  }
}

function parseAuthReturnIntent(value: string | null) {
  if (!value) {
    return undefined
  }

  const parsed = JSON.parse(value) as Partial<AuthReturnIntent>

  if (
    parsed.kind !== authReturnIntentKind ||
    typeof parsed.user_id !== 'string' ||
    !isAuthReturnFlow(parsed.flow) ||
    typeof parsed.return_path !== 'string' ||
    typeof parsed.expires_at !== 'number' ||
    !isAllowedAuthReturnPath(parsed.return_path) ||
    !isRecentAuthReturnSurface(parsed.surface)
  ) {
    clearAuthReturnIntent()
    return undefined
  }

  return parsed as AuthReturnIntent
}

function parseRecentAuthReturnIntent(value: string | null) {
  if (!value) {
    return undefined
  }

  const parsed = JSON.parse(value) as Partial<RecentAuthReturnIntent>

  if (
    parsed.kind !== recentAuthReturnIntentKind ||
    typeof parsed.user_id !== 'string' ||
    typeof parsed.return_path !== 'string' ||
    typeof parsed.expires_at !== 'number' ||
    !isAllowedRecentAuthReturnPath(parsed.return_path) ||
    !isRecentAuthReturnSurface(parsed.surface)
  ) {
    clearRecentAuthReturnIntent()
    return undefined
  }

  return parsed as RecentAuthReturnIntent
}

function isAllowedRecentAuthReturnPath(path: string) {
  return path === '/app/settings' || path.startsWith('/app/settings?')
}

function isAllowedAuthReturnPath(path: string) {
  return path === '/app' || path.startsWith('/app/') || path.startsWith('/app?')
}

function isAuthReturnFlow(value: unknown): value is AuthReturnFlow {
  return value === 'oauth_connect'
}

function isRecentAuthReturnSurface(
  value: unknown,
): value is RecentAuthReturnSurface {
  return (
    value === 'profile' || value === 'security' || value === 'api_credentials'
  )
}

function canUseSessionStorage() {
  return typeof window !== 'undefined' && 'sessionStorage' in window
}
