import Link from 'next/link'
import type { ReactNode } from 'react'

import { Credits } from '@/components/directions/credits'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { travelPaths } from '@/lib/travel/routes'

export function V3Shell({
  children,
  home = false,
}: {
  children: ReactNode
  home?: boolean
}) {
  return (
    <div className="v3">
      <div className="v3-page">
        <header className="v3-top">
          <Link className="v3-brand" href={travelPaths.home('3')}>
            {siteConfig.name}
          </Link>
          <nav aria-label="Main">
            {!home && <Link href={travelPaths.home('3')}>Ask again</Link>}
            <Link href={frontendPaths.auth} prefetch={false}>
              Sign in
            </Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="v3-foot">
          <Credits />
        </footer>
      </div>
    </div>
  )
}
