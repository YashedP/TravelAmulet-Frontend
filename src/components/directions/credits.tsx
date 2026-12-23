import Link from 'next/link'

import { DirectionSwitch } from './direction-switch'

/** Source credit, on every page of every direction. */
export function Credits({ map = false }: { map?: boolean }) {
  return (
    <>
      <p>
        Travel text from{' '}
        <a href="https://en.wikivoyage.org">English Wikivoyage</a> contributors,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
        . Weather from <a href="https://open-meteo.com">Open-Meteo</a>, averages
        for 2021 to 2025. Advisories from the{' '}
        <a href="https://travel.state.gov">US Department of State</a>.
        {map && (
          <>
            {' '}
            Map from{' '}
            <a href="https://www.naturalearthdata.com">Natural Earth</a>.
          </>
        )}
      </p>
      <nav aria-label="Legal">
        <Link href="/legal/terms" prefetch={false}>
          Terms
        </Link>
        <Link href="/legal/privacy" prefetch={false}>
          Privacy
        </Link>
      </nav>
      <DirectionSwitch />
    </>
  )
}
