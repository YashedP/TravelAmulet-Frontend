'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

import { parseVersion, versions } from '@/lib/travel/routes'

function Links() {
  const pathname = usePathname()
  const params = useSearchParams()
  const current = parseVersion(params.get('v') ?? undefined)
  return versions.map((version) => {
    const query = new URLSearchParams(params)
    query.set('v', version)
    return (
      <Link
        key={version}
        href={`${pathname}?${query}`}
        aria-current={version === current ? 'true' : undefined}
      >
        {version}
      </Link>
    )
  })
}

/** Round 1 only: the same page in the other two directions. */
export function DirectionSwitch() {
  return (
    <nav className="direction-switch" aria-label="Design direction">
      Direction
      <Suspense>
        <Links />
      </Suspense>
    </nav>
  )
}
