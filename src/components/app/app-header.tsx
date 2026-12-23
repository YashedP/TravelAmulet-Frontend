'use client'
import { Menu } from 'lucide-react'
import { useAppFrame } from '@/components/app/app-frame-state'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { BrandMark } from '@/components/brand-mark'
export function AppHeader() {
  const { openMobile, setOpenMobile } = useAppFrame()
  return (
    <header className="topbar">
      <SessionBoundaryLink href={frontendPaths.appDashboard}>
        <span>
          <BrandMark />
          {siteConfig.name}
        </span>
      </SessionBoundaryLink>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open navigation"
        aria-expanded={openMobile}
        onClick={() => setOpenMobile(!openMobile)}
      >
        <Menu />
      </Button>
    </header>
  )
}
