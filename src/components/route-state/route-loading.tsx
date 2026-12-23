import { AuthRouteLoading } from './route-auth-loading'
import { AppRouteLoading } from './route-app-loading'
import { LoadingLine } from './loading-line'
import { PublicRouteFrame, SessionRouteFrame } from './route-frame'

type RouteLoadingProps = { label?: string; surface?: 'content' }

export function RouteLoading({
  label = 'Loading',
  surface,
}: RouteLoadingProps) {
  if (label === 'Loading app') {
    return surface === 'content' ? (
      <AppRouteLoading />
    ) : (
      <SessionRouteFrame>
        <AppRouteLoading />
      </SessionRouteFrame>
    )
  }
  if (label === 'Checking session') return <AuthRouteLoading label={label} />
  return (
    <PublicRouteFrame>
      <section className="read" aria-label={label} aria-busy="true">
        <LoadingLine className="line24 w42 bar14" />
        <LoadingLine className="w100" />
        <LoadingLine className="w92" />
        <LoadingLine className="w64" />
      </section>
    </PublicRouteFrame>
  )
}
