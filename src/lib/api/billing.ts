import { queryOptions } from '@tanstack/react-query'

import { apiPaths } from '@/config/paths'

import { apiEmpty, apiGet, apiJson } from './client'
import type {
  BillingSubscriptionResponse,
  CreateCheckoutRequest,
  UrlResponse,
} from './types'

export const billingApiPaths = apiPaths.billing

export const billingQueryKeys = {
  all: ['billing'] as const,
  user: (userId: string) => ['billing', userId] as const,
  subscription: (userId: string) =>
    ['billing', userId, 'subscription'] as const,
} as const

export const billingStaleTimes = {
  subscription: 60_000,
} as const

type BillingGetOptions = {
  signal?: AbortSignal
}

type CsrfTokenSource =
  | string
  | null
  | undefined
  | (() => string | null | undefined | Promise<string | null | undefined>)

export function billingSubscriptionQueryOptions(
  userId: string | undefined,
  initialData?: BillingSubscriptionResponse,
  billingEnabled = true,
) {
  return queryOptions({
    queryKey: billingQueryKeys.subscription(userId ?? 'anonymous'),
    queryFn: ({ signal }) => getBillingSubscription({ signal }),
    enabled: billingEnabled && Boolean(userId),
    staleTime: billingStaleTimes.subscription,
    refetchOnWindowFocus: true,
    initialData,
    retry: false,
  })
}

export function getBillingSubscription(options: BillingGetOptions = {}) {
  return apiGet<BillingSubscriptionResponse>(apiPaths.billing.subscription, {
    signal: options.signal,
  })
}

export function createBillingCheckout(
  body: CreateCheckoutRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<UrlResponse, CreateCheckoutRequest>(
    apiPaths.billing.checkout,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function createBillingPortal(csrfToken: CsrfTokenSource) {
  return apiEmpty<UrlResponse>(apiPaths.billing.portal, {
    method: 'POST',
    csrfToken,
  })
}
