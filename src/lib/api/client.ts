import { apiPaths, backendOwnedPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'

import {
  ApiProblemError,
  isProblemDetails,
  problemContentType,
  type ProblemDetails,
} from './problem'
import type { UrlResponse } from './types'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type MutatingMethod = Exclude<HttpMethod, 'GET'>
type JsonMethod = Exclude<MutatingMethod, 'DELETE'>
type CsrfTokenSource =
  | string
  | null
  | undefined
  | (() => string | null | undefined | Promise<string | null | undefined>)

type ApiRequestOptions = Omit<RequestInit, 'body' | 'credentials' | 'method'>

type ApiJsonOptions<TBody> = ApiRequestOptions & {
  method: JsonMethod
  body: TBody
  csrfToken: CsrfTokenSource
}

type ApiMergePatchOptions<TBody> = ApiRequestOptions & {
  body: TBody
  csrfToken: CsrfTokenSource
}

type ApiMultipartOptions = ApiRequestOptions & {
  method: MutatingMethod
  formData: FormData
  csrfToken: CsrfTokenSource
}

type ApiEmptyOptions<TBody = unknown> = ApiRequestOptions & {
  method: MutatingMethod
  body?: TBody
  csrfToken: CsrfTokenSource
}

const jsonContentType = 'application/json'
const mergePatchContentType = 'application/merge-patch+json'
const noContentStatus = 204
const unauthorizedStatus = 401

export async function apiGet<TResponse>(
  path: string,
  options: ApiRequestOptions = {},
) {
  return apiRequest<TResponse>(path, {
    ...options,
    method: 'GET',
  })
}

export async function apiJson<TResponse, TBody>(
  path: string,
  options: ApiJsonOptions<TBody>,
) {
  const { body, csrfToken, headers, ...requestOptions } = options

  return apiRequest<TResponse>(path, {
    ...requestOptions,
    method: options.method,
    headers: await withCsrfHeader(headers, csrfToken, jsonContentType),
    body: JSON.stringify(body),
  })
}

export async function apiMergePatch<TResponse, TBody>(
  path: string,
  options: ApiMergePatchOptions<TBody>,
) {
  const { body, csrfToken, headers, ...requestOptions } = options

  return apiRequest<TResponse>(path, {
    ...requestOptions,
    method: 'PATCH',
    headers: await withCsrfHeader(headers, csrfToken, mergePatchContentType),
    body: JSON.stringify(body),
  })
}

export async function apiMultipart<TResponse>(
  path: string,
  options: ApiMultipartOptions,
) {
  const { formData, csrfToken, headers, ...requestOptions } = options

  return apiRequest<TResponse>(path, {
    ...requestOptions,
    method: options.method,
    headers: await withCsrfHeader(headers, csrfToken),
    body: formData,
  })
}

export async function apiEmpty<TResponse = void, TBody = unknown>(
  path: string,
  options: ApiEmptyOptions<TBody>,
) {
  const { body, csrfToken, headers, ...requestOptions } = options
  const hasBody = body !== undefined

  return apiRequest<TResponse>(path, {
    ...requestOptions,
    method: options.method,
    headers: await withCsrfHeader(
      headers,
      csrfToken,
      hasBody ? jsonContentType : undefined,
    ),
    body: hasBody ? JSON.stringify(body) : undefined,
  })
}

export function isExternalUrlResponse(value: unknown): value is UrlResponse {
  if (!value || typeof value !== 'object') {
    return false
  }

  return typeof (value as Partial<UrlResponse>).url === 'string'
}

export function redirectToExternalUrl(response: UrlResponse) {
  window.location.assign(buildApiUrl(response.url))
}

export function buildApiAssetUrl(path: string, cacheKey?: string | number) {
  const url = buildApiUrl(path)

  if (cacheKey === undefined) {
    return url
  }

  const separator = url.includes('?') ? '&' : '?'

  return `${url}${separator}v=${encodeURIComponent(String(cacheKey))}`
}

export function buildApiBrowserUrl(path: string) {
  return buildApiUrl(path)
}

/**
 * Recovers a request rejected with `401 unauthorized` because its short-lived
 * access cookie expired. The session layer installs it in the browser.
 */
export type UnauthorizedRecovery = {
  /** Advances after every successful credential refresh. */
  generation: () => number
  /**
   * Resolves `true` when the request should be retried once, `false` when the
   * original 401 should stand, and rejects to replace the 401 with a refresh
   * failure that must not end the session.
   */
  recover: (sentAtGeneration: number) => Promise<boolean>
}

let unauthorizedRecovery: UnauthorizedRecovery | undefined

export function setUnauthorizedRecovery(recovery: UnauthorizedRecovery) {
  unauthorizedRecovery = recovery

  return () => {
    if (unauthorizedRecovery === recovery) {
      unauthorizedRecovery = undefined
    }
  }
}

const unauthorizedProblemCode = 'unauthorized'

// Session bootstrap, the refresh call itself, and sign-in flows never trigger
// a refresh: they either cannot carry an access cookie or are what issues one.
// Logout authenticates with the refresh cookie when the access token has
// expired, so it never needs (and must never wait on) a refresh.
const refreshExemptPaths: readonly string[] = [
  apiPaths.session.current,
  apiPaths.auth.refresh,
  apiPaths.auth.logout,
  apiPaths.auth.password,
  apiPaths.auth.resetPassword,
]
const refreshExemptPathTrees: readonly string[] = [
  apiPaths.auth.emailChallenges,
  apiPaths.auth.passwordResetEmailChallenges,
]

export function canRecoverUnauthorized(path: string) {
  if (!path.startsWith(`${backendOwnedPaths.apiPrefix}/`)) {
    return false
  }

  const pathname = path.split(/[?#]/, 1)[0] ?? path

  return (
    !refreshExemptPaths.includes(pathname) &&
    !refreshExemptPathTrees.some(
      (tree) => pathname === tree || pathname.startsWith(`${tree}/`),
    )
  )
}

/**
 * Sends JSON and hands back the response unread, for replies that arrive in
 * pieces. A refusal before the first piece throws like every other request.
 */
export async function apiStream<TBody>(
  path: string,
  options: ApiJsonOptions<TBody>,
) {
  const { body, csrfToken, headers, ...requestOptions } = options
  const nextHeaders = await withCsrfHeader(headers, csrfToken, jsonContentType)
  nextHeaders.set('Accept', 'text/event-stream')

  return apiResponse(path, {
    ...requestOptions,
    method: options.method,
    headers: nextHeaders,
    body: JSON.stringify(body),
  })
}

async function apiRequest<TResponse>(
  path: string,
  init: RequestInit & { method: HttpMethod },
) {
  const response = await apiResponse(path, init)

  if (response.status === noContentStatus) {
    return undefined as TResponse
  }

  return parseJsonResponse<TResponse>(response)
}

async function apiResponse(
  path: string,
  init: RequestInit & { method: HttpMethod },
) {
  const url = buildApiUrl(path)
  const recovery = canRecoverUnauthorized(path)
    ? unauthorizedRecovery
    : undefined
  const sentAtGeneration = recovery?.generation()
  let response = await fetchWithProblemFallback(url, init)

  if (
    recovery &&
    sentAtGeneration !== undefined &&
    response.status === unauthorizedStatus
  ) {
    const problem = await problemFromResponse(response)

    if (
      problem.code !== unauthorizedProblemCode ||
      !(await recovery.recover(sentAtGeneration))
    ) {
      throw problem
    }

    // Retried exactly once; a second 401 is final.
    response = await fetchWithProblemFallback(url, init)
  }

  if (!response.ok) {
    throw await problemFromResponse(response)
  }

  return response
}

async function parseJsonResponse<TResponse>(response: Response) {
  const text = await response.text()

  if (!text) {
    return undefined as TResponse
  }

  return JSON.parse(text) as TResponse
}

async function problemFromResponse(response: Response) {
  const contentType = response.headers.get('content-type') ?? ''

  if (contentType.includes(problemContentType)) {
    const body = await safeJson(response)

    if (isProblemDetails(body)) {
      return new ApiProblemError(body, response)
    }
  }

  return new ApiProblemError(
    fallbackProblem(response.status, response.statusText),
    response,
  )
}

async function fetchWithProblemFallback(
  input: string,
  init: RequestInit & { method: HttpMethod },
) {
  try {
    return await fetch(input, {
      ...init,
      credentials: 'include',
    })
  } catch (error) {
    if (isAbortError(error)) {
      throw error
    }

    throw new ApiProblemError({
      type: 'about:blank',
      title: 'Network error',
      status: 0,
      detail:
        'We could not reach our server. Check your connection, then try again.',
      code: 'network_error',
    })
  }
}

function isAbortError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'AbortError'
  )
}

async function safeJson(response: Response) {
  try {
    return (await response.json()) as unknown
  } catch {
    return undefined
  }
}

function fallbackProblem(status: number, statusText: string): ProblemDetails {
  return {
    type: 'about:blank',
    title: statusText || 'Request failed',
    status,
    detail:
      status >= 500
        ? 'Something went wrong on our side. Try again.'
        : 'Our server did not accept this. Try again later.',
    code: 'request_failed',
  }
}

async function withCsrfHeader(
  headers: HeadersInit | undefined,
  csrfToken: CsrfTokenSource,
  contentType?: string,
) {
  const nextHeaders = new Headers(headers)
  const token = await resolveCsrfToken(csrfToken)

  if (!token) {
    throw new ApiProblemError({
      type: 'about:blank',
      title: 'Missing CSRF token',
      status: 0,
      detail: 'Reload the page and try again.',
      code: 'missing_csrf_token',
    })
  }

  if (contentType) {
    nextHeaders.set('Content-Type', contentType)
  }

  nextHeaders.set('X-CSRF-Token', token)

  return nextHeaders
}

async function resolveCsrfToken(csrfToken: CsrfTokenSource) {
  if (typeof csrfToken === 'function') {
    return csrfToken()
  }

  return csrfToken
}

function buildApiUrl(path: string) {
  if (isAbsoluteUrl(path)) {
    return path
  }

  return `${siteConfig.apiBaseUrl}${path}`
}

function isAbsoluteUrl(path: string) {
  return /^https?:\/\//.test(path)
}
