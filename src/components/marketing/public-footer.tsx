import Link from 'next/link'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'

const footerSections = [
  {
    title: 'Site',
    links: [
      { label: 'Ask a question', href: frontendPaths.home },
      { label: 'How it works', href: frontendPaths.how },
      { label: 'Recent changes', href: frontendPaths.changes },
      { label: 'Documentation', href: frontendPaths.docs },
      { label: 'Credits', href: frontendPaths.credits },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of Service', href: frontendPaths.legalPage('terms') },
      { label: 'Privacy Policy', href: frontendPaths.legalPage('privacy') },
      { label: 'Cookie Policy', href: frontendPaths.legalPage('cookies') },
    ],
  },
] as const

/** Under the documentation. Every other page has the frame's own foot. */
export function PublicFooter() {
  return (
    <footer className="pfoot">
      <div className="pfoot-in">
        <div className="pbuild">
          <h3>Questions or a mistake</h3>
          <a className="mail" href={siteConfig.links.issues}>
            <span className="ul">Open an issue on GitHub</span>
          </a>
        </div>
        <div className="pcols">
          {footerSections.map((section) => (
            <div key={section.title}>
              <h3>{section.title}</h3>
              <ul>
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} prefetch={false}>
                      <span className="ul">{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  )
}
