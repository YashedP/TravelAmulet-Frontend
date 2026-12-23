import { appPageClassName, type AppPageWidth } from '@/components/app/app-page'
import { frontendPaths } from '@/config/paths'

/** The page header and width each signed-in page draws, so a route state stands where that page will. */
export type AppRouteShape = {
  kind: 'settings' | 'trips'
  title: string
  width: AppPageWidth
}

export function appRouteShape(pathname: string | null): AppRouteShape {
  return pathname === frontendPaths.appSettings
    ? { kind: 'settings', title: 'Account', width: 'focused' }
    : { kind: 'trips', title: 'Saved trips', width: 'data' }
}

/** Settings has a width of its own, so its route states take its class too. */
export function routeStateClassName({ kind, width }: AppRouteShape) {
  return appPageClassName(
    width,
    kind === 'settings' ? 'pg-route-state pg-settings' : 'pg-route-state',
  )
}
