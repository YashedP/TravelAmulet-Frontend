'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Dialog } from 'radix-ui'
import { BookOpen, Code, LifeBuoy, Settings } from 'lucide-react'
import { AppFrameProvider, useAppFrame } from '@/components/app/app-frame-state'
import { AppHeader } from '@/components/app/app-header'
import {
  appNavIcons as icons,
  appNavItems,
  appNavItemIsActive,
} from '@/components/app/app-navigation'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { LoadingBar } from './loading-bar'
import { frontendPaths, backendOwnedPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { buildApiBrowserUrl } from '@/lib/api/client'
import { BrandMark } from '@/components/brand-mark'

/** The shared sidebar needs a resolved session. This frame contains no account data. */
function PendingSidebar() {
  const pathname = usePathname()
  const { isMobile, openMobile, setOpenMobile } = useAppFrame()
  const side = (
    <aside
      className={
        isMobile ? 'pg-route-state side is-open' : 'pg-route-state side'
      }
      aria-label="Sidebar"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a')) setOpenMobile(false)
      }}
    >
      {isMobile && <Dialog.Title className="sr">Sidebar</Dialog.Title>}
      <SessionBoundaryLink className="brand" href={frontendPaths.appDashboard}>
        <BrandMark />
        {siteConfig.name}
      </SessionBoundaryLink>
      <div className="group">Overview</div>
      {appNavItems.map((item) => {
        const Icon = icons[item.icon]
        return (
          <SessionBoundaryLink
            key={item.href}
            href={item.href}
            className="item"
            aria-current={
              appNavItemIsActive(pathname, item.href) ? 'page' : undefined
            }
          >
            <Icon />
            {item.label}
          </SessionBoundaryLink>
        )
      })}
      <div className="spacer" />
      <div className="group">Account</div>
      <SessionBoundaryLink
        href={frontendPaths.appSettings}
        className="item"
        aria-current={
          pathname === frontendPaths.appSettings ? 'page' : undefined
        }
      >
        <Settings />
        Settings
      </SessionBoundaryLink>
      <Link
        href={frontendPaths.docs}
        prefetch={false}
        target="_blank"
        rel="noopener noreferrer"
        className="item"
      >
        <BookOpen />
        Documentation
      </Link>
      <a
        className="item"
        href={buildApiBrowserUrl(backendOwnedPaths.apiDocs)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Code />
        API Docs
      </a>
      <a className="item" href={`mailto:${siteConfig.supportEmail}`}>
        <LifeBuoy />
        Support
      </a>
      <div className="item user sk-user" aria-hidden="true">
        <span className="avatar" />
        <LoadingBar className="account-bar" />
      </div>
    </aside>
  )
  if (!isMobile) return side
  return (
    <Dialog.Root open={openMobile} onOpenChange={setOpenMobile}>
      <Dialog.Portal>
        <Dialog.Content
          asChild
          onCloseAutoFocus={returnFocusToMenu}
          aria-describedby={undefined}
        >
          {side}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function SessionRouteFrame({ children }: { children: ReactNode }) {
  return (
    <AppFrameProvider>
      <AppHeader />
      <div className="app">
        <PendingSidebar />
        <main className="main">
          <div className="sheet">{children}</div>
        </main>
      </div>
    </AppFrameProvider>
  )
}

export function PublicRouteFrame({ children }: { children: ReactNode }) {
  return (
    <div className="pg-route-state">
      <div className="pub">
        <header className="bar">
          <Link className="brand" href={frontendPaths.home}>
            <BrandMark />
            {siteConfig.name}
          </Link>
        </header>
        <main className="sheet">
          <div className="page stack">{children}</div>
        </main>
      </div>
    </div>
  )
}

/** The header's menu button opened the drawer, so closing it (Escape, a tap outside) puts focus back there. */
function returnFocusToMenu(event: Event) {
  const menu = document.querySelector<HTMLElement>(
    '.topbar button[aria-label="Open navigation"]',
  )
  if (!menu) return
  event.preventDefault()
  menu.focus()
}
