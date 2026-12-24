import Link from 'next/link'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'

/** Under every page: the site's pages, the policies, then the source credit. */
export function Credits() {
  return (
    <>
      <nav aria-label="More">
        <Link href={frontendPaths.how}>How it works</Link>
        <Link href={frontendPaths.changes}>Recent changes</Link>
        <Link href={frontendPaths.credits}>Credits</Link>
        <Link href={frontendPaths.docs} prefetch={false}>
          Docs
        </Link>
        <a href={siteConfig.links.api} aria-label="Code on GitHub">
          Code
        </a>
      </nav>
      <nav aria-label="Policies">
        <Link href={frontendPaths.legalPage('terms')} prefetch={false}>
          Terms
        </Link>
        <Link href={frontendPaths.legalPage('privacy')} prefetch={false}>
          Privacy
        </Link>
        <Link href={frontendPaths.legalPage('cookies')} prefetch={false}>
          Cookies
        </Link>
      </nav>
      <p>
        Travel text from{' '}
        <a href="https://en.wikivoyage.org">English Wikivoyage</a> contributors,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
        . Weather by <a href="https://open-meteo.com">Open-Meteo.com</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
        Advisories from the{' '}
        <a href="https://travel.state.gov">US Department of State</a>.
      </p>
    </>
  )
}
