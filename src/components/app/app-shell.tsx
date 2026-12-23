'use client'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { AppHeader } from '@/components/app/app-header'
import { AppSidebar } from '@/components/app/app-sidebar'
import { AppFrameProvider } from '@/components/app/app-frame-state'
import { useSessionQuery } from '@/lib/api/session'
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    main.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  const { data: session } = useSessionQuery()
  if (!session?.authenticated || session.requires_onboarding) return null
  return (
    <AppFrameProvider>
      <div className="app-viewport">
        <AppHeader />
        <div className="app">
          <AppSidebar session={session} />
          <main className="main" ref={main}>
            <div className="sheet">{children}</div>
          </main>
        </div>
      </div>
    </AppFrameProvider>
  )
}
