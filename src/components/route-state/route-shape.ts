import { appPageClassName, type AppPageWidth } from '@/components/app/app-page'
import { appRouteTitle } from '@/components/app/app-navigation'
import { frontendPaths } from '@/config/paths'

/** The page header and width each signed-in page draws, so a route state stands where that page will. */
export type AppRouteShape = {
  kind: 'settings' | 'page' | 'item'
  title: string
  description: string | null
  width: AppPageWidth
}

const pages: Readonly<
  Record<
    string,
    Pick<AppRouteShape, 'description' | 'width'> & { title?: string }
  >
> = {
  [frontendPaths.appDashboard]: {
    description: 'Welcome to your dashboard',
    width: 'data',
  },
  [frontendPaths.app]: {
    description: 'Welcome to your dashboard',
    width: 'data',
  },
  [frontendPaths.appGoals]: {
    // the Goals page is headed with the product's own name
    title: 'Law of 100',
    description: 'Do something 100 times to master it',
    width: 'data',
  },
  [frontendPaths.appBilling]: {
    description: 'Manage your subscription and billing',
    width: 'focused',
  },
}

export function appRouteShape(pathname: string | null): AppRouteShape {
  const path = pathname ?? frontendPaths.appDashboard
  const title = appRouteTitle(path)
  if (path === frontendPaths.appSettings)
    return {
      kind: 'settings',
      title,
      description: null,
      width: 'focused',
    }
  const page = pages[path]
  if (page) return { kind: 'page', ...page, title: page.title ?? title }
  // One goal: its title is the goal's own, so it is not drawn.
  return { kind: 'item', title, description: null, width: 'focused' }
}

/** Settings has a width of its own, so its route states take its class too. */
export function routeStateClassName({ kind, width }: AppRouteShape) {
  return appPageClassName(
    width,
    kind === 'settings' ? 'pg-route-state pg-settings' : 'pg-route-state',
  )
}
