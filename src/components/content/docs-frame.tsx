'use client'

import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { DocPage } from '@/lib/api/types'
import { DocsMobileNav } from './docs-mobile-nav'
import { DocsSidebar } from './docs-sidebar'
import { PublicFrame } from './public-frame'

export function DocsFrame({
  children,
  tree,
  appName,
  supportEmail,
  apiDocsUrl,
  loading = false,
  defaultPath,
}: {
  children: ReactNode
  tree?: DocPage
  appName: string
  supportEmail: string
  apiDocsUrl: string
  defaultPath?: string
  loading?: boolean
}) {
  const pathname = usePathname()
  const router = useRouter()
  const navigation = tree
    ? {
        tree,
        currentPath:
          decodeURIComponent(pathname.replace(/^\/docs\/?/, '')) ||
          defaultPath ||
          '',
        supportEmail,
        apiDocsUrl,
      }
    : null
  return (
    <PublicFrame
      appName={appName}
      sidebar={
        navigation ? (
          <DocsSidebar {...navigation} />
        ) : (
          <aside className="side" aria-label="Documentation navigation">
            <div className="group">Docs</div>
            {!loading ? (
              <Button variant="ghost" onClick={() => router.refresh()}>
                Try again
              </Button>
            ) : null}
          </aside>
        )
      }
      mobileNav={
        navigation ? (
          <DocsMobileNav {...navigation} />
        ) : !loading ? (
          <span className="browse">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => router.refresh()}
            >
              Try again
            </Button>
          </span>
        ) : null
      }
    >
      {children}
    </PublicFrame>
  )
}
