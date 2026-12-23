'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckIcon, CreditCardIcon, TriangleAlertIcon } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'

import { AppPage, AppPageHeader } from '@/components/app/app-page'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SettingsRow } from '@/components/settings/settings-row'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Segmented } from '@/components/ui/segmented'
import { Skeleton } from '@/components/ui/skeleton'
import { State } from '@/components/ui/state'
import { Tag } from '@/components/ui/tag'
import { frontendPaths } from '@/config/paths'
import { isBillingEnabled } from '@/lib/billing/availability'
import {
  billingSubscriptionQueryOptions,
  billingQueryKeys,
  createBillingCheckout,
  createBillingPortal,
} from '@/lib/api/billing'
import { redirectToExternalUrl } from '@/lib/api/client'
import { hasProblemCode, problemMessage } from '@/lib/api/problem'
import {
  ensureSessionCsrfToken,
  invalidateSession,
  useBrowserSessionCsrf,
  useSessionQuery,
} from '@/lib/api/session'
import type {
  BillingCheckoutInterval,
  BillingCheckoutPlan,
  BillingSubscriptionResponse,
  Subscription,
} from '@/lib/api/types'
import { purchaseSelectionFromSearchParams } from '@/lib/auth/purchase-intent'
import { onPress } from '@/lib/press'

import {
  billingActionErrorMessage,
  billingDateLabel,
  subscriptionStatusPresentation,
} from './billing-utils'

type BillingPlan = {
  id: 'free' | BillingCheckoutPlan
  name: string
  monthlyPrice: string
  monthlyPeriod: string
  yearlyPrice: string
  yearlyPeriod: string
  description: string
  features: string[]
  popular?: boolean
}

const billingPlans: BillingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    monthlyPrice: '$0',
    monthlyPeriod: 'Free forever',
    yearlyPrice: '$0',
    yearlyPeriod: 'Free forever',
    description: 'Perfect for getting started',
    features: ['3 goals maximum', 'Basic goal tracking', 'Community support'],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPrice: '$29',
    monthlyPeriod: 'month',
    yearlyPrice: '$279',
    yearlyPeriod: 'year',
    description: 'For serious goal achievers',
    features: ['25 goals maximum', 'Export goals as JSON', 'Email support'],
    popular: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    monthlyPrice: '$99',
    monthlyPeriod: 'month',
    yearlyPrice: '$950',
    yearlyPeriod: 'year',
    description: 'For teams and power users',
    features: ['Unlimited goals', 'Export goals as JSON', 'Priority support'],
  },
]

export function BillingView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const sessionQuery = useSessionQuery()
  const session = sessionQuery.data
  const billingEnabled = isBillingEnabled(session)
  const userId = session?.user?.id
  const { csrfTokenValue, hasCsrfToken } = useBrowserSessionCsrf(session)
  const purchaseSelection = purchaseSelectionFromSearchParams(searchParams)
  const [interval, setInterval] = useState<BillingCheckoutInterval>(
    () => purchaseSelection?.interval ?? 'monthly',
  )
  const [actionError, setActionError] = useState<string>()
  const checkoutSessionId = searchParams.get('session_id')
  const initialBillingData =
    session?.subscription && session.entitlements
      ? {
          subscription: session.subscription,
          entitlements: session.entitlements,
        }
      : undefined
  const billingQuery = useQuery({
    ...billingSubscriptionQueryOptions(
      userId,
      initialBillingData,
      billingEnabled,
    ),
  })

  useEffect(() => {
    if (!billingEnabled || !checkoutSessionId) {
      return
    }

    void Promise.all([
      invalidateSession(queryClient),
      userId
        ? queryClient.invalidateQueries({
            queryKey: billingQueryKeys.subscription(userId),
          })
        : Promise.resolve(),
    ])
  }, [billingEnabled, checkoutSessionId, queryClient, userId])

  useEffect(() => {
    if (!session || billingEnabled) {
      return
    }

    router.replace(frontendPaths.app)
    router.refresh()
  }, [billingEnabled, router, session])

  const checkoutMutation = useMutation({
    mutationFn: (planId: BillingCheckoutPlan) =>
      createBillingCheckout(
        {
          plan_id: planId,
          interval,
        },
        () => csrfTokenValue,
      ),
    onMutate: () => {
      setActionError(undefined)
    },
    onSuccess: (response) => {
      redirectToExternalUrl(response)
    },
    onError: (error) => {
      if (hasProblemCode(error, 'active_subscription')) {
        void Promise.all([
          invalidateSession(queryClient),
          userId
            ? queryClient.invalidateQueries({
                queryKey: billingQueryKeys.subscription(userId),
              })
            : Promise.resolve(),
        ])
      }

      setActionError(billingActionErrorMessage(error))
    },
  })

  const portalMutation = useMutation({
    mutationFn: async () => {
      const csrfToken = await ensureSessionCsrfToken(queryClient)

      return createBillingPortal(csrfToken)
    },
    onMutate: () => {
      setActionError(undefined)
    },
    onSuccess: (response) => {
      redirectToExternalUrl(response)
    },
    onError: (error) => {
      setActionError(billingActionErrorMessage(error))
    },
  })

  const billingData = billingQuery.data

  if (session && !billingEnabled) {
    return null
  }

  if (sessionQuery.isPending || (billingQuery.isPending && !billingData)) {
    return <BillingSkeleton interval={interval} />
  }

  // A failed background re-read keeps cached billing and session data.
  if (!session?.authenticated || !billingData) {
    return (
      <BillingPageFrame>
        <div className="blk billing-error" role="alert">
          <EmptyState
            icon={<TriangleAlertIcon />}
            title="Billing could not load"
            description={problemMessage(
              billingQuery.error ?? sessionQuery.error,
            )}
          />
        </div>
      </BillingPageFrame>
    )
  }

  const paidProviderReady = Boolean(
    billingData.subscription.provider_customer_id,
  )

  return (
    <BillingPageFrame>
      {checkoutSessionId && (
        <Alert>
          <AlertTitle>Billing updated</AlertTitle>
          <AlertDescription>
            We are refreshing your plan and entitlement state. It may take a
            moment for provider updates to finish processing.
          </AlertDescription>
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Billing action failed</AlertTitle>
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      <CurrentPlanRow
        billing={billingData}
        portalPending={portalMutation.isPending}
        portalReady={hasCsrfToken}
        canManageSubscription={paidProviderReady}
        onManageSubscription={() => {
          portalMutation.mutate()
        }}
      />

      <section className="billing-plans" aria-labelledby="available-plans">
        <div className="billing-plans-head">
          <h2 id="available-plans">Available Plans</h2>
          <BillingInterval interval={interval} onChange={setInterval} />
        </div>

        <div className="billing-plan-list">
          {billingPlans.map((plan) => (
            <BillingPricingRow
              key={plan.id}
              plan={plan}
              selected={purchaseSelection?.plan === plan.id}
              interval={interval}
              subscription={billingData.subscription}
              hasCsrfToken={hasCsrfToken}
              checkoutPending={checkoutMutation.isPending}
              checkoutPlanId={checkoutMutation.variables}
              canStartCheckout={canStartBillingCheckout(
                billingData.subscription,
              )}
              onCheckout={(planId) => {
                checkoutMutation.mutate(planId)
              }}
            />
          ))}
        </div>
      </section>
    </BillingPageFrame>
  )
}

function BillingPageFrame({ children }: { children: ReactNode }) {
  return (
    <AppPage width="focused" className="pg-billing">
      <AppPageHeader
        title="Billing"
        description="Manage your subscription and billing"
      />
      {children}
    </AppPage>
  )
}

function CurrentPlanRow({
  billing,
  canManageSubscription,
  portalPending,
  portalReady,
  onManageSubscription,
}: {
  billing: BillingSubscriptionResponse
  canManageSubscription: boolean
  portalPending: boolean
  portalReady: boolean
  onManageSubscription: () => void
}) {
  const { subscription, entitlements } = billing
  const price = formatSubscriptionPrice(subscription)
  const dateLabel = billingDateLabel(subscription)

  return (
    <SettingsRow title="Current Plan" description="Your active subscription">
      <div className="how">
        <div className="billing-current">
          <h2>{subscription.plan_id}</h2>
          {price && <span className="billing-current-price">{price}</span>}
          <SubscriptionStatus subscription={subscription} />
        </div>
        {entitlements.priority_support && (
          <div>
            <span className="tag">Priority Support</span>
          </div>
        )}
        {dateLabel && <p className="small">{dateLabel}</p>}
        {canManageSubscription && (
          <div className="billing-actions">
            <Button
              disabled={!portalReady || portalPending}
              onClick={onManageSubscription}
            >
              <CreditCardIcon data-icon="inline-start" />
              {portalPending ? 'Opening...' : 'Manage Subscription'}
            </Button>
          </div>
        )}
      </div>
    </SettingsRow>
  )
}

function BillingPricingRow({
  plan,
  selected,
  interval,
  subscription,
  hasCsrfToken,
  checkoutPending,
  checkoutPlanId,
  canStartCheckout,
  onCheckout,
}: {
  plan: BillingPlan
  selected: boolean
  interval: BillingCheckoutInterval
  subscription: Subscription
  hasCsrfToken: boolean
  checkoutPending: boolean
  checkoutPlanId: BillingCheckoutPlan | undefined
  canStartCheckout: boolean
  onCheckout: (planId: BillingCheckoutPlan) => void
}) {
  const currentPlan = subscription.plan_id === plan.id
  const checkoutPlan = isBillingCheckoutPlan(plan.id) ? plan.id : undefined
  const activeCheckout = checkoutPending && checkoutPlanId === checkoutPlan
  const price = interval === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice
  const period = interval === 'monthly' ? plan.monthlyPeriod : plan.yearlyPeriod

  return (
    <SettingsRow
      title={plan.name}
      description={plan.description}
      status={
        (plan.popular || selected) && (
          <Tag>{selected ? 'Selected plan' : 'Most Popular'}</Tag>
        )
      }
    >
      <div className="how">
        <BillingPlanDetails plan={plan} price={price} period={period} />
        <div className="billing-actions">
          {currentPlan ? (
            <Button variant="outline" disabled>
              Current Plan
            </Button>
          ) : checkoutPlan && canStartCheckout ? (
            <Button
              variant={plan.popular ? 'default' : 'outline'}
              disabled={!hasCsrfToken || checkoutPending}
              onClick={() => {
                onCheckout(checkoutPlan)
              }}
            >
              {activeCheckout ? 'Opening...' : `Upgrade to ${plan.name}`}
            </Button>
          ) : (
            <Button variant="outline" disabled>
              Managed in portal
            </Button>
          )}
        </div>
      </div>
    </SettingsRow>
  )
}

function isBillingCheckoutPlan(
  planId: BillingPlan['id'],
): planId is BillingCheckoutPlan {
  return planId !== 'free'
}

function canStartBillingCheckout(subscription: Subscription) {
  return (
    subscription.plan_id === 'free' &&
    subscription.provider === 'none' &&
    !subscription.provider_customer_id &&
    !subscription.provider_subscription_id
  )
}

function SubscriptionStatus({ subscription }: { subscription: Subscription }) {
  if (subscription.cancel_at_period_end) {
    return <State kind="canceled" label="Cancels at period end" />
  }

  const presentation = subscriptionStatusPresentation(subscription.status)

  return <State kind={presentation.kind} label={presentation.label} />
}

function BillingInterval({
  interval,
  onChange,
}: {
  interval: BillingCheckoutInterval
  onChange?: (interval: BillingCheckoutInterval) => void
}) {
  return (
    <Segmented aria-label="Billing interval">
      <button
        type="button"
        aria-pressed={interval === 'monthly'}
        disabled={!onChange}
        {...onPress(() => onChange?.('monthly'))}
      >
        Monthly
      </button>
      <button
        type="button"
        aria-pressed={interval === 'yearly'}
        disabled={!onChange}
        {...onPress(() => onChange?.('yearly'))}
      >
        Yearly <span className="billing-saving">Save 20%</span>
      </button>
    </Segmented>
  )
}

function BillingPlanDetails({
  plan,
  price,
  period,
}: {
  plan: BillingPlan
  price: string
  period: string
}) {
  return (
    <>
      <div className="billing-price">
        <strong>{price}</strong>
        <span>/ {period}</span>
      </div>
      <ul className="billing-features">
        {plan.features.map((feature) => (
          <li key={feature}>
            <CheckIcon aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function BillingSkeleton({ interval }: { interval: BillingCheckoutInterval }) {
  return (
    <BillingPageFrame>
      <SettingsRow title="Current Plan" description="Your active subscription">
        <div className="how" aria-hidden="true">
          <div className="billing-current billing-loading-current">
            <Skeleton />
          </div>
          <div className="billing-loading-date">
            <Skeleton />
          </div>
        </div>
      </SettingsRow>
      <section className="billing-plans" aria-labelledby="available-plans">
        <div className="billing-plans-head">
          <h2 id="available-plans">Available Plans</h2>
          <BillingInterval interval={interval} />
        </div>
        <div className="billing-plan-list">
          {billingPlans.map((plan) => (
            <SettingsRow
              key={plan.id}
              title={plan.name}
              description={plan.description}
              status={plan.popular && <Tag>Most Popular</Tag>}
            >
              <div className="how">
                <BillingPlanDetails
                  plan={plan}
                  price={
                    interval === 'monthly'
                      ? plan.monthlyPrice
                      : plan.yearlyPrice
                  }
                  period={
                    interval === 'monthly'
                      ? plan.monthlyPeriod
                      : plan.yearlyPeriod
                  }
                />
                <div className="billing-loading-action" aria-hidden="true">
                  <Skeleton />
                </div>
              </div>
            </SettingsRow>
          ))}
        </div>
      </section>
    </BillingPageFrame>
  )
}

function formatSubscriptionPrice(subscription: Subscription) {
  if (!subscription.amount || subscription.amount === 0) {
    return undefined
  }

  const amount = subscription.amount / 100
  const currency = subscription.currency || 'usd'
  const interval = subscription.interval === 'yearly' ? 'year' : 'month'
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount)

  return `${formatted}/${interval}`
}
