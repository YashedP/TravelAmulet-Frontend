import type { ReactNode } from 'react'
import { Suspense } from 'react'

import { AuthNavigationFocus } from '@/components/auth/auth-navigation-focus'
import { PurchaseIntentCapture } from '@/components/auth/purchase-intent-capture'

type AuthLayoutProps = { children: ReactNode }

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <AuthNavigationFocus>
      <Suspense>
        <PurchaseIntentCapture />
      </Suspense>
      {children}
    </AuthNavigationFocus>
  )
}
