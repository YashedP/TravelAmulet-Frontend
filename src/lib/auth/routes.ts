import { frontendPaths } from '@/config/paths'
import type { SessionResponse } from '@/lib/api/types'
import { isBillingEnabled } from '@/lib/billing/availability'

import { consumePurchaseIntent, purchaseBillingPath } from './purchase-intent'

export function authSuccessPath(session: SessionResponse) {
  if (!session.authenticated) {
    return frontendPaths.auth
  }

  if (session.requires_onboarding) {
    return frontendPaths.authOnboarding
  }

  return frontendPaths.appDashboard
}

export function authPostSuccessPath(session: SessionResponse) {
  const defaultPath = authSuccessPath(session)

  if (!session.authenticated || session.requires_onboarding) {
    return defaultPath
  }

  const purchaseIntent = consumePurchaseIntent()
  const path =
    purchaseIntent && isBillingEnabled(session)
      ? purchaseBillingPath(purchaseIntent)
      : frontendPaths.appDashboard
  recentAuthDestination = { path, at: Date.now() }
  return path
}

// A form that has just signed someone in navigates to the destination above, and the same session update makes the
// page's guest boundary redirect too. The boundary follows the form's destination (a plan's billing page) instead of
// sending the person to the dashboard, for a few seconds after the sign-in.
const recentAuthDestinationMs = 10_000
let recentAuthDestination: { path: string; at: number } | null = null

export function peekRecentAuthDestination(now = Date.now()) {
  return recentAuthDestination &&
    now - recentAuthDestination.at < recentAuthDestinationMs
    ? recentAuthDestination.path
    : null
}

export function clearRecentAuthDestination() {
  recentAuthDestination = null
}
