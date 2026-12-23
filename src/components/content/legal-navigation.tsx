'use client'

import { usePathname } from 'next/navigation'

import { PressLink, usePressNavigation } from '@/components/press-link'

const legalPages = [
  ['terms', 'Terms of Service'],
  ['privacy', 'Privacy Policy'],
  ['cookies', 'Cookie Policy'],
] as const

export function LegalNavigation() {
  const pathname = usePathname()
  const { current, open } = usePressNavigation(pathname)
  const slug = current.split('/').at(-1)
  return (
    <nav className="lnav" aria-label="Legal pages">
      <span className="small">Legal</span>
      {legalPages.map(([key, title]) => (
        <PressLink
          key={key}
          href={`/legal/${key}`}
          current={slug === key}
          onOpen={() => open(`/legal/${key}`)}
        >
          {title}
        </PressLink>
      ))}
    </nav>
  )
}
