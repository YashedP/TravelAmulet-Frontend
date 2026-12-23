import Link from 'next/link'
import type { ReactNode } from 'react'

import { Credits } from '@/components/directions/credits'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { cn } from '@/lib/utils'
import { travelPaths } from '@/lib/travel/routes'

/** Reading panel on the left, the map held still on the right. */
export function V2Shell({
  children,
  map,
  home = false,
}: {
  children: ReactNode
  map: ReactNode
  home?: boolean
}) {
  return (
    <div className="v2">
      <div className={cn('v2-split', home && 'v2-homepage')}>
        <div className="v2-panel">
          <header className="v2-top">
            <Link className="v2-brand" href={travelPaths.home('2')}>
              {siteConfig.name}
            </Link>
            <nav aria-label="Main">
              {!home && <Link href={travelPaths.home('2')}>Ask again</Link>}
              <Link href={frontendPaths.auth} prefetch={false}>
                Sign in
              </Link>
            </nav>
          </header>
          <main>{children}</main>
          <footer className="v2-foot">
            <Credits map />
          </footer>
        </div>
        <div className="v2-ground">{map}</div>
      </div>
    </div>
  )
}
