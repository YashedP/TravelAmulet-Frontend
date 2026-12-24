import Link from 'next/link'

import { frontendPaths } from '@/config/paths'

/** Source credit, on every page. */
export function Credits() {
  return (
    <>
      <p>
        Travel text from{' '}
        <a href="https://en.wikivoyage.org">English Wikivoyage</a> contributors,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
        . Weather by <a href="https://open-meteo.com">Open-Meteo.com</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
        Advisories from the{' '}
        <a href="https://travel.state.gov">US Department of State</a>.{' '}
        <Link href={frontendPaths.credits}>All credits</Link>
      </p>
      <nav aria-label="More">
        <Link href={frontendPaths.how}>How it works</Link>
        <Link href={frontendPaths.changes}>Recent changes</Link>
        <Link href={frontendPaths.docs} prefetch={false}>
          Documentation
        </Link>
        <Link href={frontendPaths.legalPage('terms')} prefetch={false}>
          Terms
        </Link>
        <Link href={frontendPaths.legalPage('privacy')} prefetch={false}>
          Privacy
        </Link>
      </nav>
    </>
  )
}
