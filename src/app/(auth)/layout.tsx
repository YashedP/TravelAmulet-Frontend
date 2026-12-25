import { Suspense, type ReactNode } from 'react'

import { AuthNavigationFocus } from '@/components/auth/auth-navigation-focus'
import { Saving } from '@/components/auth/saving'
import { RouteLoading } from '@/components/route-state/route-loading'

type AuthLayoutProps = { children: ReactNode }

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <AuthNavigationFocus>
      {/* the address is read in the browser, and until then the session is
          being checked anyway */}
      <Suspense fallback={<RouteLoading label="Checking session" />}>
        <Saving>{children}</Saving>
      </Suspense>
    </AuthNavigationFocus>
  )
}
