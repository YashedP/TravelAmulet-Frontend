import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { apiPaths } from '@/config/paths'
import { clearFarewell } from '@/lib/auth/farewell'
import { clearAnswerToSave } from '@/lib/auth/routes'

import { logout } from './auth'
import { apiGet, setUnauthorizedRecovery } from './client'
import { isApiProblemError } from './problem'
import {
  noteSessionEnded,
  noteSessionRead,
  noteSignedIn,
  prepareSignOut,
  refreshSessionCredentials,
  sendWithCsrfRecovery,
  type CsrfTokenSupplier,
  sessionRefreshBlockMark,
  sessionRefreshGeneration,
} from './session-refresh'
import type { Profile, SessionResponse, User } from './types'

export const sessionQueryKey = ['session'] as const

type SessionRequestOptions = {
  signal?: AbortSignal
}

type SessionCsrfQueryState = {
  isError: boolean
  isFetchedAfterMount: boolean
  isFetching: boolean
}

/**
 * Plain `GET /v1/session`: never refreshes. What it reports about the
 * browser's credentials is passed to the refresh coordinator, which is how a
 * rejected refresh is lifted once the user is signed in again.
 */
async function requestSession(options: SessionRequestOptions = {}) {
  const blockMark = sessionRefreshBlockMark()
  const session = await apiGet<SessionResponse>(apiPaths.session.current, {
    signal: options.signal,
  })

  noteSessionRead(blockMark, session)

  return session
}

/** Plain session read for the refresh coordinator's 429 check. */
function readSessionCredentials() {
  return requestSession()
}

/**
 * Reads the browser session. When the backend reports `refresh_required`
 * (the access cookie expired but a refresh cookie is present), it refreshes
 * once through the shared coordinator and reads the session again, so callers
 * never observe a signed-out state for a refreshable session.
 *
 * A transient refresh failure rejects instead of reporting signed out.
 */
export async function getSession(options: SessionRequestOptions = {}) {
  const session = await requestSession(options)

  if (!session.refresh_required) {
    return session
  }

  const outcome = await refreshSessionCredentials(
    refreshCsrfToken(() => session.csrf_token),
    readSessionCredentials,
  )

  if (outcome === 'refreshed') {
    return requestSession(options)
  }

  // The backend cleared both auth cookies with the rejected refresh (or with
  // the rate-limited one that the follow-up session read showed had ended).
  return { ...session, refresh_required: false }
}

export function sessionQueryOptions() {
  return queryOptions({
    queryKey: sessionQueryKey,
    queryFn: async ({ client, signal }) => {
      const session = await getSession({ signal })

      dropAuthenticatedDataAfterSignOut(client, session)

      return session
    },
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

export function useSessionQuery() {
  return useQuery(sessionQueryOptions())
}

/** Whether any way to sign in works. Unknown until the session is read. */
export function signInOpen(session: SessionResponse | undefined) {
  const config = session?.public_config
  return Boolean(
    config?.email_enabled ||
    config?.google_oauth_enabled ||
    config?.github_oauth_enabled,
  )
}

export function invalidateSession(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: sessionQueryKey })
}

export function setSession(queryClient: QueryClient, session: SessionResponse) {
  const previousSession =
    queryClient.getQueryData<SessionResponse>(sessionQueryKey)
  const previousUserId = previousSession?.user?.id
  const nextUserId = session.user?.id

  if (previousUserId && previousUserId !== nextUserId) {
    clearClientCache(queryClient)
  }

  if (session.authenticated) {
    noteSignedIn()
    // whoever left before is not the one who is here now
    clearFarewell()
  }

  queryClient.setQueryData(sessionQueryKey, session)
}

/** Drops every cached query after the session ended, and stops refreshes. */
export function clearAuthenticatedSession(queryClient: QueryClient) {
  noteSessionEnded()
  clearAnswerToSave()
  clearClientCache(queryClient)
}

/**
 * Ends the browser session with `POST /v1/auth/logout`, which the backend
 * honours with an expired access token and which never triggers a refresh,
 * so a rejected or failing refresh cannot stop a sign-out. Refresh is blocked
 * first, and an in-flight refresh is awaited, so no new cookies can land after
 * logout clears them.
 *
 * Resolves once the backend holds no session for this browser: logout
 * succeeded, or it failed but a session read shows the cookies are already
 * gone (for example a response lost after the backend cleared them). Rejects
 * only while the session may still be live; the caller should keep the user
 * signed in and report the error. Callers clear local state on success.
 */
export async function signOutBrowserSession(queryClient: QueryClient) {
  await prepareSignOut()

  try {
    await sendWithCsrfRecovery(
      logout,
      refreshCsrfToken(() =>
        sessionCsrfToken(
          queryClient.getQueryData<SessionResponse>(sessionQueryKey),
        ),
      ),
    )
  } catch (error) {
    const session = await requestSession().catch(() => undefined)

    if (!session || session.authenticated || session.refresh_required) {
      throw error
    }
  }
}

export function clearClientCache(queryClient: QueryClient) {
  queryClient.clear()
}

/**
 * When a session read flips from signed in to signed out (refresh rejected,
 * session ended elsewhere), drop every other cached query, matching the
 * explicit sign-out path. The session entry itself is replaced by the caller.
 */
function dropAuthenticatedDataAfterSignOut(
  queryClient: QueryClient,
  nextSession: SessionResponse,
) {
  const previousSession =
    queryClient.getQueryData<SessionResponse>(sessionQueryKey)

  if (!previousSession?.authenticated || nextSession.authenticated) {
    return
  }

  clearAnswerToSave()
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== sessionQueryKey[0],
  })
}

/**
 * Lets the API client refresh an expired access cookie and retry once when a
 * signed-in request returns `401 unauthorized`. Requests from anonymous
 * visitors never trigger a refresh. Returns the uninstall function.
 */
export function installSessionRefresh(queryClient: QueryClient) {
  return setUnauthorizedRecovery({
    generation: sessionRefreshGeneration,
    recover: async (sentAtGeneration) => {
      const session = queryClient.getQueryData<SessionResponse>(sessionQueryKey)

      if (!session?.authenticated) {
        return false
      }

      const outcome = await refreshSessionCredentials(
        refreshCsrfToken(
          () =>
            sessionCsrfToken(
              queryClient.getQueryData<SessionResponse>(sessionQueryKey),
            ),
          (token) => patchSessionCsrfToken(queryClient, token),
        ),
        readSessionCredentials,
        sentAtGeneration,
      )

      // On `signed_out` the original 401 stands, and the global unauthorized
      // handler re-reads the session, which now reports signed out.
      return outcome === 'refreshed'
    },
  })
}

/**
 * Recovers an API resource the browser loads itself, such as the avatar
 * `<img>`, which cannot go through the API client and so cannot refresh an
 * expired access cookie on its own. Call it once after such a load fails.
 *
 * It re-reads the session through the session query, which runs the shared
 * single-flight refresh only when the backend reports `refresh_required`, so
 * a load that failed for another reason (a missing avatar) sends no refresh.
 * Resolves `true` when the browser holds a valid access cookie and the load
 * is worth one more attempt. Anonymous visitors resolve `false` without a
 * request. A rejected refresh leaves the session query signed out, exactly as
 * for any other request.
 */
export async function recoverSessionForBrowserLoad(queryClient: QueryClient) {
  const session = queryClient.getQueryData<SessionResponse>(sessionQueryKey)

  if (!session?.authenticated) {
    return false
  }

  try {
    const next = await queryClient.fetchQuery({
      ...sessionQueryOptions(),
      staleTime: 0,
    })

    return next.authenticated
  } catch {
    return false
  }
}

/**
 * Uses the cached CSRF token unless the backend just refused it (or none is
 * cached), then reads a fresh one with a plain session read, which never
 * refreshes, so it cannot wait on the refresh that asked for it.
 */
function refreshCsrfToken(
  cachedToken: () => string | undefined,
  onFreshToken?: (token: string) => void,
): CsrfTokenSupplier {
  return async ({ fresh }) => {
    const cached = fresh ? undefined : cachedToken()

    if (cached) {
      return cached
    }

    const token = sessionCsrfToken(await requestSession())

    if (token) {
      onFreshToken?.(token)
    }

    return token
  }
}

/**
 * Sends a change with the session's CSRF token, signed in or not. When the
 * token went stale it is read again and the request is sent once more.
 */
export async function sendWithSessionCsrf<T>(
  queryClient: QueryClient,
  send: Parameters<typeof sendWithCsrfRecovery<T>>[0],
) {
  const cached = () =>
    sessionCsrfToken(queryClient.getQueryData<SessionResponse>(sessionQueryKey))

  // A page that opens with a question asks while the frame reads the session.
  // Two first reads would each set a token, and one of them would be refused.
  if (!cached()) await ensureSessionCsrfToken(queryClient).catch(() => {})

  return sendWithCsrfRecovery(
    send,
    refreshCsrfToken(cached, (token) =>
      patchSessionCsrfToken(queryClient, token),
    ),
  )
}

function patchSessionCsrfToken(queryClient: QueryClient, csrfToken: string) {
  queryClient.setQueryData<SessionResponse>(sessionQueryKey, (session) =>
    session && session.csrf_token !== csrfToken
      ? { ...session, csrf_token: csrfToken }
      : session,
  )
}

export function invalidateSessionOnUnauthorized(
  queryClient: QueryClient,
  error: unknown,
) {
  if (!isApiProblemError(error) || error.status !== 401) {
    return false
  }

  const session = queryClient.getQueryData<SessionResponse>(sessionQueryKey)

  if (!session?.authenticated) {
    return false
  }

  void invalidateSession(queryClient)

  return true
}

export function patchSessionUser(queryClient: QueryClient, user: User) {
  queryClient.setQueryData<SessionResponse>(sessionQueryKey, (session) => {
    if (!session) {
      return session
    }

    return {
      ...session,
      user,
    }
  })
}

export function patchSessionUserFields(
  queryClient: QueryClient,
  fields: Partial<User>,
) {
  queryClient.setQueryData<SessionResponse>(sessionQueryKey, (session) => {
    if (!session?.user) {
      return session
    }

    return {
      ...session,
      user: {
        ...session.user,
        ...fields,
      },
    }
  })
}

export function patchSessionProfile(
  queryClient: QueryClient,
  profile: Profile,
) {
  queryClient.setQueryData<SessionResponse>(sessionQueryKey, (session) => {
    if (!session) {
      return session
    }

    return {
      ...session,
      profile,
    }
  })
}

export async function ensureSessionCsrfToken(queryClient: QueryClient) {
  const session = await queryClient.fetchQuery(sessionQueryOptions())

  return sessionCsrfToken(session)
}

export function sessionCsrfToken(session: SessionResponse | undefined) {
  return session?.csrf_token
}

export function browserSessionCsrfToken(
  session: SessionResponse | undefined,
  browserReady: boolean,
) {
  return browserReady ? sessionCsrfToken(session) : undefined
}

export function sessionCsrfUnavailable(
  query: SessionCsrfQueryState,
  hasCsrfToken: boolean,
) {
  // A failed background re-read leaves the cached CSRF token usable.
  return (
    !hasCsrfToken &&
    (query.isError || (query.isFetchedAfterMount && !query.isFetching))
  )
}

export function useBrowserSessionCsrf(session: SessionResponse | undefined) {
  const browserReady = useSyncExternalStore(
    subscribeBrowserReady,
    browserReadySnapshot,
    serverBrowserReadySnapshot,
  )
  const csrfTokenValue = browserSessionCsrfToken(session, browserReady)

  return {
    browserReady,
    csrfTokenValue,
    hasCsrfToken: Boolean(csrfTokenValue),
  }
}

export function recentAuthExpiresAt(session: SessionResponse | undefined) {
  return session?.recent_auth?.expires_at
}

export function isRecentAuthVerified(
  session: SessionResponse | undefined,
  now = Date.now(),
) {
  const expiresAt = recentAuthExpiresAt(session)

  if (!session?.recent_auth?.verified || !expiresAt) {
    return false
  }

  const expiresAtMs = Date.parse(expiresAt)

  return Number.isFinite(expiresAtMs) && expiresAtMs > now
}

export function useRecentAuthStatus(session: SessionResponse | undefined) {
  const [now, setNow] = useState(() => Date.now())
  const expiresAt = recentAuthExpiresAt(session)
  const expiresAtMs = expiresAt ? Date.parse(expiresAt) : Number.NaN
  const expiresInMs = Number.isFinite(expiresAtMs)
    ? Math.max(0, expiresAtMs - now)
    : 0
  const verified = isRecentAuthVerified(session, now)

  useEffect(() => {
    if (!verified || expiresInMs <= 0) {
      return
    }

    const timeout = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(expiresInMs, 2_147_483_647),
    )

    return () => window.clearTimeout(timeout)
  }, [expiresInMs, verified])

  useEffect(() => {
    const timeout = window.setTimeout(() => setNow(Date.now()), 0)

    return () => window.clearTimeout(timeout)
  }, [expiresAt, session?.recent_auth?.verified])

  return {
    verified,
    expires_at: expiresAt,
    expires_in_ms: expiresInMs,
  }
}

function subscribeBrowserReady() {
  return () => undefined
}

function browserReadySnapshot() {
  return true
}

function serverBrowserReadySnapshot() {
  return false
}
