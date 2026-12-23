import { CreditCard, FolderOpen, LayoutDashboard, Settings } from 'lucide-react'

import { frontendPaths } from '@/config/paths'
import type { SessionResponse } from '@/lib/api/types'
import { isBillingEnabled } from '@/lib/billing/availability'

export type AppNavIcon =
  'layout-dashboard' | 'folder-open' | 'settings' | 'credit-card'

export const appNavIcons = {
  'layout-dashboard': LayoutDashboard,
  'folder-open': FolderOpen,
  settings: Settings,
  'credit-card': CreditCard,
} satisfies Record<AppNavIcon, unknown>

export type AppNavItem = { label: string; href: string; icon: AppNavIcon }

export const appNavItems = [
  {
    label: 'Dashboard',
    href: frontendPaths.appDashboard,
    icon: 'layout-dashboard' as AppNavIcon,
  },
  {
    label: 'Goals',
    href: frontendPaths.appGoals,
    icon: 'folder-open' as AppNavIcon,
  },
] as const

export const appUserNavItems = [
  {
    label: 'Settings',
    href: frontendPaths.appSettings,
    icon: 'settings' as AppNavIcon,
  },
  {
    label: 'Billing',
    href: frontendPaths.appBilling,
    icon: 'credit-card' as AppNavIcon,
  },
] as const

export function visibleAppUserNavItems(session: SessionResponse) {
  return isBillingEnabled(session)
    ? appUserNavItems
    : appUserNavItems.filter((item) => item.href !== frontendPaths.appBilling)
}

export function appRouteTitle(pathname: string) {
  if (pathname === frontendPaths.appDashboard) {
    return 'Dashboard'
  }

  if (
    pathname === frontendPaths.appGoals ||
    pathname.startsWith('/app/goals/')
  ) {
    return 'Goals'
  }

  if (pathname === frontendPaths.appSettings) {
    return 'Settings'
  }

  if (pathname === frontendPaths.appBilling) {
    return 'Billing'
  }

  return 'App'
}

export function appNavItemIsActive(pathname: string, href: string) {
  if (href === frontendPaths.appDashboard) {
    return pathname === href
  }

  return pathname === href || pathname.startsWith(`${href}/`)
}
