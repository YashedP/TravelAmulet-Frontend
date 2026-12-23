'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { buildApiBrowserUrl } from '@/lib/api/client'
import { clearPurchaseIntent } from '@/lib/auth/purchase-intent'
import { BrandMark } from '@/components/brand-mark'

const navLinks = [{ label: 'Documentation', href: '/docs' }] as const

type PublicNavbarProps = {
  appName?: string
  isAuthenticated?: boolean
  requiresOnboarding?: boolean
}

export function PublicNavbar({
  appName = siteConfig.name,
  isAuthenticated = false,
  requiresOnboarding = false,
}: PublicNavbarProps) {
  const actionHref = isAuthenticated
    ? requiresOnboarding
      ? frontendPaths.authOnboarding
      : frontendPaths.appDashboard
    : frontendPaths.auth
  const actionLabel = isAuthenticated ? 'Dashboard' : 'Get Started'
  const apiDocsUrl = buildApiBrowserUrl('/docs/api/')
  const pathname = usePathname()
  const isCurrent = (href: string) => Boolean(pathname?.startsWith(href))

  return (
    <header className="pnav">
      <div className="pnav-in">
        <Link href={frontendPaths.home} className="pbrand">
          <BrandMark aria-hidden="true" />
          <span>{appName}</span>
        </Link>
        <nav className="plinks" aria-label="Main">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isCurrent(link.href) ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
          <a href={apiDocsUrl}>API Docs</a>
        </nav>
        <div className="pnav-act">
          <Button asChild variant="secondary">
            <SessionBoundaryLink
              href={actionHref}
              onClick={clearPurchaseIntent}
            >
              {actionLabel}
            </SessionBoundaryLink>
          </Button>
          <Sheet>
            <span className="pnav-menu">
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                >
                  <Menu aria-hidden="true" />
                </Button>
              </SheetTrigger>
            </span>
            <SheetContent
              showCloseButton={false}
              onOpenAutoFocus={(event) => {
                const first = (
                  event.target as HTMLElement
                ).querySelector<HTMLAnchorElement>('nav a')
                if (first) {
                  event.preventDefault()
                  first.focus({ preventScroll: true })
                }
              }}
            >
              <div className="pdrawer">
                <header>
                  <SheetTitle className="sr-only">Navigation</SheetTitle>
                  <SheetDescription className="sr-only">
                    Public site navigation
                  </SheetDescription>
                  <SheetClose asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close"
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </SheetClose>
                </header>
                <nav aria-label="Public site navigation">
                  {navLinks.map((link) => (
                    <SheetClose key={link.href} asChild>
                      <Link
                        href={link.href}
                        aria-current={isCurrent(link.href) ? 'page' : undefined}
                      >
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}
                  <SheetClose asChild>
                    <a href={apiDocsUrl}>API Documentation</a>
                  </SheetClose>
                </nav>
                <SheetClose asChild>
                  <Button asChild>
                    <SessionBoundaryLink
                      href={actionHref}
                      className="wide"
                      onClick={clearPurchaseIntent}
                    >
                      {actionLabel}
                    </SessionBoundaryLink>
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
