import 'server-only'

import { cache } from 'react'

import { apiPaths } from '@/config/paths'
import { serverConfig } from '@/config/server'

import {
  ApiProblemError,
  isProblemDetails,
  problemContentType,
  type ProblemDetails,
} from './problem'
import type { DocsResponse, LegalPage } from './types'

export const contentApiPaths = apiPaths.content

export const contentQueryKeys = {
  docs: ['content', 'docs'] as const,
  docsPage: (path: string) => ['content', 'docs', path] as const,
  legalPage: (page: string) => ['content', 'legal', page] as const,
} as const

const jsonContentType = 'application/json'
const publicContentRevalidateSeconds = 300
const contentTimeoutMs = 10_000

export const getDocsPage = cache(async (path?: string) => {
  if (!path) {
    return contentGet<DocsResponse>(contentApiPaths.docs)
  }

  return contentGet<DocsResponse>(contentApiPaths.docsPage(encodePath(path)))
})

export const getLegalPage = cache(async (page: string) => {
  return contentGet<LegalPage>(contentApiPaths.legalPage(encodePath(page)))
})

/**
 * Public data, read by the website's server and kept for a few minutes.
 * `fresh` asks the API every time, for a reply that few visitors share.
 */
export async function contentGet<TResponse>(
  path: string,
  {
    fresh = false,
    timeoutMs = contentTimeoutMs,
  }: { fresh?: boolean; timeoutMs?: number } = {},
) {
  const response = await fetch(contentUrl(path), {
    method: 'GET',
    headers: {
      Accept: jsonContentType,
    },
    // a page says that the API is away instead of waiting for it
    signal: AbortSignal.timeout(timeoutMs),
    ...(fresh
      ? { cache: 'no-store' }
      : { next: { revalidate: publicContentRevalidateSeconds } }),
  })

  if (!response.ok) {
    throw await problemFromResponse(response)
  }

  return (await response.json()) as TResponse
}

function contentUrl(path: string) {
  return new URL(path, serverConfig.apiOrigin)
}

function encodePath(path: string) {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

async function problemFromResponse(response: Response) {
  const contentType = response.headers.get('content-type') ?? ''

  if (contentType.includes(problemContentType)) {
    const body = await safeJson(response)

    if (isProblemDetails(body)) {
      return new ApiProblemError(body, response)
    }
  }

  return new ApiProblemError(fallbackProblem(response), response)
}

async function safeJson(response: Response) {
  try {
    return (await response.json()) as unknown
  } catch {
    return undefined
  }
}

function fallbackProblem(response: Response): ProblemDetails {
  return {
    type: 'about:blank',
    title: response.statusText || 'Request failed',
    status: response.status,
    detail:
      response.status >= 500
        ? 'Something went wrong on our side. Try again.'
        : 'Our server did not accept this. Try again later.',
    code: 'request_failed',
  }
}
