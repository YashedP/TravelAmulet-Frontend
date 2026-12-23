import { postSessionRefresh } from './auth'
import { ApiProblemError, hasProblemCode, isApiProblemError } from './problem'

/**
 * `refreshed`: the backend set a new access cookie (and usually a rotated
 * refresh cookie). `signed_out`: the refresh cookie was missing, unknown,
 * expired, or reused, and the backend cleared both auth cookies; or such a
 * rejection was already seen and no new credentials have appeared since.
 *
 * A 429 is ambiguous. The backend rate-limits refresh only for a token it has
 * already rejected, and clears both auth cookies in that response, but a
 * proxy in front of the API can also answer 429. So a 429 is followed by one
 * plain session read: if it reports signed out with no refresh cookie, the
 * outcome is `signed_out`; otherwise the 429 stands.
 *
 * Any other failure (network, 403 CSRF after one retry with a fresh token,
 * a 429 the session read does not explain, 500) rejects with its
 * `ApiProblemError` and leaves the session in place.
 */
export type SessionRefreshOutcome = 'refreshed' | 'signed_out'

/**
 * Supplies a CSRF token for refresh or logout. `fresh: false` may return a
 * cached token; `fresh: true` must read one from the backend now, because the
 * cached token was just refused.
 */
export type CsrfTokenSupplier = (options: {
  fresh: boolean
}) => string | null | undefined | Promise<string | null | undefined>

/** What a session read reports about the browser's credentials. */
export type SessionCredentialState = {
  authenticated: boolean
  refresh_required: boolean
}

/**
 * Reads `GET /v1/session` without refreshing, which is never rate limited.
 * Used once after a rate-limited refresh to learn whether the session is over.
 */
export type SessionReader = () => Promise<SessionCredentialState>

const invalidRefreshTokenCode = 'invalid_refresh_token'
const invalidCsrfTokenCode = 'invalid_csrf_token'
const rateLimitedStatus = 429

/**
 * Cooldown after a 429 whose `Retry-After` is absent or unreadable. It matches
 * the backend's refresh rate-limit window, so a missing header (an older
 * backend that does not expose it through CORS, or a proxy that strips it)
 * never turns into repeated refresh attempts against a backend that is still
 * refusing them.
 */
export const rateLimitFallbackCooldownMs = 15 * 60_000

let inFlight: Promise<SessionRefreshOutcome> | undefined
let generation = 0
let rateLimitedUntil = 0
let rateLimitError: ApiProblemError | undefined
let sessionEnded = false
let blockEpoch = 0

/** Advances after every successful refresh. */
export function sessionRefreshGeneration() {
  return generation
}

/**
 * Advances whenever refresh becomes blocked: the session ended or the backend
 * rate-limited refresh. Read it before sending `GET /v1/session` and pass it
 * to `noteSessionRead`, so a read already in flight when the block began
 * cannot lift it.
 */
export function sessionRefreshBlockMark() {
  return blockEpoch
}

/**
 * Lifts refresh blocks that a session read proves stale. `mark` is the value
 * of `sessionRefreshBlockMark()` when the read was sent.
 *
 * - `authenticated`: the browser holds a valid access cookie again (sign-in or
 *   a refresh in another tab), so both an ended session and a rate-limit
 *   cooldown are over.
 * - `refresh_required`: a refresh cookie exists again. The backend clears the
 *   refresh cookie when it rejects one, so this is a new cookie and may be
 *   tried once; a rate-limit cooldown still stands.
 */
export function noteSessionRead(mark: number, session: SessionCredentialState) {
  if (mark !== blockEpoch) {
    return
  }

  if (session.authenticated) {
    sessionEnded = false
    clearRateLimit()
    return
  }

  if (session.refresh_required) {
    sessionEnded = false
  }
}

/** A sign-in issued new credentials: lift every refresh block. */
export function noteSignedIn() {
  sessionEnded = false
  clearRateLimit()
}

/**
 * The session is over (refresh rejected, logout, or the current session
 * deleted). No refresh is sent again until a session read or sign-in shows
 * new credentials, so 401s arriving in the meantime cannot each send a
 * refresh that has no cookie to exchange.
 */
export function noteSessionEnded() {
  sessionEnded = true
  blockEpoch += 1
}

/**
 * Blocks refresh for a sign-out and waits for a refresh already in flight, so
 * that refresh's new cookies cannot arrive after logout has cleared them.
 */
export async function prepareSignOut() {
  noteSessionEnded()
  await inFlight?.catch(() => undefined)
}

/**
 * Runs at most one `POST /v1/auth/refresh` at a time and shares its outcome
 * with every caller that arrives while it is in flight.
 *
 * Once a refresh is rejected (or the session otherwise ends), every call
 * resolves `signed_out` without a request until `noteSessionRead` or
 * `noteSignedIn` shows new credentials.
 *
 * `sentAtGeneration` is the generation observed when a failed request was
 * sent. If a refresh has completed since, the request only needs a retry, so
 * no new refresh is started.
 *
 * After a 429, `readSession` is called once. When it reports the user signed
 * out with no refresh cookie, the 429 is treated like a rejected refresh.
 * Otherwise (still authenticated, a refresh cookie still present, or the read
 * failing), further refreshes fail fast with the same error until the
 * backend's `Retry-After` has elapsed, or `rateLimitFallbackCooldownMs` when
 * the header is absent or invalid.
 */
export function refreshSessionCredentials(
  csrfToken: CsrfTokenSupplier,
  readSession: SessionReader,
  sentAtGeneration?: number,
): Promise<SessionRefreshOutcome> {
  if (sessionEnded) {
    return Promise.resolve('signed_out')
  }

  if (inFlight) {
    return inFlight
  }

  if (sentAtGeneration !== undefined && sentAtGeneration !== generation) {
    return Promise.resolve('refreshed')
  }

  if (rateLimitError && Date.now() < rateLimitedUntil) {
    return Promise.reject(rateLimitError)
  }

  const refresh = runRefresh(csrfToken, readSession).finally(() => {
    if (inFlight === refresh) {
      inFlight = undefined
    }
  })
  inFlight = refresh

  return refresh
}

/** Test-only reset of the module-level coordinator state. */
export function resetSessionRefreshState() {
  inFlight = undefined
  generation = 0
  rateLimitedUntil = 0
  rateLimitError = undefined
  sessionEnded = false
  blockEpoch = 0
}

async function runRefresh(
  csrfToken: CsrfTokenSupplier,
  readSession: SessionReader,
): Promise<SessionRefreshOutcome> {
  try {
    await sendWithCsrfRecovery(postSessionRefresh, csrfToken)
  } catch (error) {
    if (hasProblemCode(error, invalidRefreshTokenCode)) {
      noteSessionEnded()
      return 'signed_out'
    }

    if (isApiProblemError(error) && error.status === rateLimitedStatus) {
      // Read before the cooldown is set, so a read reporting the user signed
      // in cannot lift the cooldown this 429 imposes.
      if (await reportsSignedOut(readSession)) {
        noteSessionEnded()
        return 'signed_out'
      }

      rateLimitedUntil = Date.now() + retryAfterMs(error.response)
      rateLimitError = error
      blockEpoch += 1
    }

    throw error
  }

  generation += 1
  clearRateLimit()

  return 'refreshed'
}

/**
 * The backend's CSRF cookie has a fixed lifetime and is reissued silently on a
 * later GET, so a token cached from an earlier session read can be refused.
 * On `403 invalid_csrf_token` the request is sent once more with a token read
 * now; any failure of that second attempt is final.
 */
export async function sendWithCsrfRecovery<T>(
  send: (csrfToken: () => ReturnType<CsrfTokenSupplier>) => Promise<T>,
  csrfToken: CsrfTokenSupplier,
) {
  try {
    return await send(() => csrfToken({ fresh: false }))
  } catch (error) {
    if (!hasProblemCode(error, invalidCsrfTokenCode)) {
      throw error
    }

    return send(() => csrfToken({ fresh: true }))
  }
}

/**
 * True only when a session read succeeds and shows neither a valid access
 * cookie nor a refresh cookie. A failed read proves nothing.
 */
async function reportsSignedOut(readSession: SessionReader) {
  try {
    const session = await readSession()

    return !session.authenticated && !session.refresh_required
  } catch {
    return false
  }
}

function clearRateLimit() {
  rateLimitError = undefined
  rateLimitedUntil = 0
}

function retryAfterMs(response: Response | undefined) {
  const value = response?.headers.get('retry-after')?.trim()

  if (!value) {
    return rateLimitFallbackCooldownMs
  }

  if (/^\d+$/.test(value)) {
    return Number(value) * 1_000
  }

  const date = Date.parse(value)

  return Number.isFinite(date)
    ? Math.max(0, date - Date.now())
    : rateLimitFallbackCooldownMs
}
