'use client'

import Link from 'next/link'

import { BrandMark } from '@/components/brand-mark'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'

const footerSections = [
  {
    title: 'Resources',
    links: [
      { label: 'Documentation', href: '/docs' },
      { label: 'Introduction', href: '/docs/introduction' },
      { label: 'Getting Started', href: '/docs/getting-started' },
      { label: 'Features', href: '/docs/features' },
      { label: 'Guides', href: '/docs/guides' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of Service', href: '/legal/terms' },
      { label: 'Privacy Policy', href: '/legal/privacy' },
      { label: 'Cookie Policy', href: '/legal/cookies' },
    ],
  },
] as const

export function PublicFooter() {
  return (
    <footer className="pfoot">
      <div className="pfoot-in">
        <div className="pbuild">
          <h3>Contact</h3>
          <a className="mail" href={`mailto:${siteConfig.supportEmail}`}>
            <span className="ul">{siteConfig.supportEmail}</span>
          </a>
        </div>
        <div className="pcols">
          {footerSections.map((section) => (
            <div key={section.title}>
              <h3>{section.title}</h3>
              <ul>
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.href}`}>
                    <Link href={link.href} prefetch={false}>
                      <span className="ul">{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pcopy">
          <Link href={frontendPaths.home}>
            <BrandMark aria-hidden="true" />
            {siteConfig.name}
          </Link>
          <div className="psocial">
            <span>
              © {new Date().getFullYear()} {siteConfig.name}. All rights
              reserved.
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
