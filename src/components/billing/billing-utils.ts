import type { StateKind } from '@/components/ui/state'
import { hasProblemCode, problemMessage } from '@/lib/api/problem'
import type { Subscription } from '@/lib/api/types'

export function subscriptionStatusPresentation(status: string): {
  label: string
  kind: StateKind
} {
  switch (status) {
    case 'active':
      return { label: 'Active', kind: 'active' }
    case 'trialing':
      return { label: 'Trialing', kind: 'queued' }
    case 'past_due':
      return { label: 'Past due', kind: 'missed' }
    case 'incomplete':
      return { label: 'Incomplete', kind: 'queued' }
    case 'incomplete_expired':
      return { label: 'Incomplete expired', kind: 'expired' }
    case 'paused':
      return { label: 'Paused', kind: 'paused' }
    case 'unpaid':
      return { label: 'Unpaid', kind: 'delivery_failed' }
    case 'canceled':
      return { label: 'Canceled', kind: 'canceled' }
    default:
      return { label: humanizeStatus(status), kind: 'queued' }
  }
}

export function billingDateLabel(subscription: Subscription) {
  if (subscription.plan_id === 'free' || !subscription.current_period_end) {
    return undefined
  }

  const date = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(subscription.current_period_end))

  if (subscription.cancel_at_period_end) {
    return `Access until: ${date}`
  }

  switch (subscription.status) {
    case 'active':
      return `Next billing date: ${date}`
    case 'trialing':
      return `Trial ends: ${date}`
    case 'canceled':
      return `Ended on: ${date}`
    default:
      return undefined
  }
}

export function billingActionErrorMessage(error: unknown) {
  if (hasProblemCode(error, 'billing_unavailable')) {
    return 'Billing is not configured in this environment.'
  }

  if (hasProblemCode(error, 'billing_portal_unavailable')) {
    return 'The billing portal is available after a paid checkout creates a provider customer.'
  }

  if (hasProblemCode(error, 'active_subscription')) {
    return 'You already have a provider-backed subscription. Manage it from the billing portal.'
  }

  if (hasProblemCode(error, 'checkout_pending')) {
    return 'Another checkout is already pending. Re-select its plan and billing interval to continue it, or wait for it to expire before choosing a different option.'
  }

  return problemMessage(error)
}

function humanizeStatus(status: string) {
  const label = status
    .trim()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

  return label || 'Unknown'
}
