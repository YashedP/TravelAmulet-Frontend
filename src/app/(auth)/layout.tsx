import type { ReactNode } from 'react'

import { AuthNavigationFocus } from '@/components/auth/auth-navigation-focus'

type AuthLayoutProps = { children: ReactNode }

export default function AuthLayout({ children }: AuthLayoutProps) {
  return <AuthNavigationFocus>{children}</AuthNavigationFocus>
}
