'use client'
import Link from 'next/link'
import { useEffect, type MouseEventHandler, type ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { usePathname } from 'next/navigation'
import { BookOpen, Code, LifeBuoy } from 'lucide-react'
import {
  appNavIcons as icons,
  appNavItemIsActive,
  appNavItems,
  visibleAppUserNavItems,
  type AppNavItem,
} from '@/components/app/app-navigation'
import { PressLink, usePressNavigation } from '@/components/press-link'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { SidebarAccount } from '@/components/app/sidebar-account'
import { useAppFrame } from '@/components/app/app-frame-state'
import { backendOwnedPaths, frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { buildApiBrowserUrl } from '@/lib/api/client'
import type { SessionResponse } from '@/lib/api/types'
import { BrandMark } from '@/components/brand-mark'
export function AppSidebar({ session }: { session: SessionResponse }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useAppFrame()
  const { current, open } = usePressNavigation(pathname)
  const link = { current, opensOnPress: !isMobile, onOpen: open }
  useEffect(() => {
    setOpenMobile(false)
  }, [pathname, setOpenMobile])
  const appName = session.public_config.app_name || siteConfig.name
  return (
    <Side
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a')) setOpenMobile(false)
      }}
    >
      <SessionBoundaryLink className="brand" href={frontendPaths.appDashboard}>
        <BrandMark />
        {appName}
      </SessionBoundaryLink>
      <div className="group">Overview</div>
      <NavItems items={appNavItems} {...link} />
      <div className="spacer" />
      <div className="group">Account</div>
      <NavItems items={visibleAppUserNavItems(session)} {...link} />
      <Link
        className="item"
        href="/docs"
        target="_blank"
        rel="noopener noreferrer"
        prefetch={false}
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
      <a
        className="item"
        href={`mailto:${session.public_config.support_email}`}
      >
        <LifeBuoy />
        Support
      </a>
      <SidebarAccount session={session} />
    </Side>
  )
}

function NavItems({
  items,
  current,
  opensOnPress,
  onOpen,
}: {
  items: readonly AppNavItem[]
  current: string
  opensOnPress: boolean
  onOpen: (href: string) => void
}) {
  return items.map((item) => {
    const Icon = icons[item.icon]
    return (
      <PressLink
        className="item"
        key={item.href}
        href={item.href}
        current={appNavItemIsActive(current, item.href)}
        opensOnPress={opensOnPress}
        onOpen={() => onOpen(item.href)}
      >
        <Icon />
        {item.label}
      </PressLink>
    )
  })
}

/** The frosted sidebar; under 1000px the same list opens as a drawer. */
function Side({
  onClick,
  children,
}: {
  onClick: MouseEventHandler<HTMLElement>
  children: ReactNode
}) {
  const { isMobile, openMobile, setOpenMobile } = useAppFrame()
  const side = (
    <aside
      className={isMobile ? 'side is-open' : 'side'}
      aria-label="Sidebar"
      data-slot="sidebar"
      onClick={onClick}
    >
      {isMobile && (
        <DialogPrimitive.Title className="sr">Sidebar</DialogPrimitive.Title>
      )}
      {children}
    </aside>
  )
  if (!isMobile) return side
  return (
    <DialogPrimitive.Root open={openMobile} onOpenChange={setOpenMobile}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          asChild
          onCloseAutoFocus={returnFocusToMenu}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            // Radix skips links and would land on Sign out; start on the
            // current page's row instead.
            event.preventDefault()
            const side = event.currentTarget as HTMLElement
            ;(
              side.querySelector<HTMLElement>('.item[aria-current="page"]') ??
              side.querySelector<HTMLElement>('.item')
            )?.focus()
          }}
        >
          {side}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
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
