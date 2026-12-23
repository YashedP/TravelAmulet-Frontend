import Link from 'next/link'

import { frontendPaths } from '@/config/paths'

export function MissingPage() {
  return (
    <main className="v1 v1-page v1-lone">
      <h1 className="v1-title">Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <p>
        <Link href={frontendPaths.home}>Back to the question box</Link>
      </p>
    </main>
  )
}
