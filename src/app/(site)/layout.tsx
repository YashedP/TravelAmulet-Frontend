import type { Metadata } from 'next'
import {
  Bricolage_Grotesque,
  Hanken_Grotesk,
  Literata,
  Public_Sans,
  Schibsted_Grotesk,
} from 'next/font/google'
import type { ReactNode } from 'react'

import { siteConfig } from '@/config/site'

import './site.css'

// Round 1 loads the type of all three directions. The chosen one keeps its own.
const hanken = Hanken_Grotesk({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-hanken',
})
const literata = Literata({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-literata',
})
const schibsted = Schibsted_Grotesk({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-schibsted',
})
const bricolage = Bricolage_Grotesque({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-bricolage',
})
const publicSans = Public_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-public-sans',
})

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.title, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
}

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={[hanken, literata, schibsted, bricolage, publicSans]
        .map((font) => font.variable)
        .join(' ')}
    >
      <body>{children}</body>
    </html>
  )
}
