'use client'

import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import type { DocPage } from '@/lib/api/types'
import { DocsSidebar } from './docs-sidebar'

type DocsMobileNavProps = {
  tree: DocPage
  currentPath: string
  supportEmail: string
  apiDocsUrl: string
}

export function DocsMobileNav(props: DocsMobileNavProps) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <span className="browse">
        <SheetTrigger asChild>
          <Button type="button" variant="secondary" size="sm">
            <Menu aria-hidden="true" />
            Browse documentation pages
          </Button>
        </SheetTrigger>
      </span>
      <SheetContent side="left" showCloseButton={false}>
        <div className="pg-docs docs-drawer">
          <SheetTitle className="sr-only">Documentation navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Browse documentation pages
          </SheetDescription>
          <DocsSidebar
            {...props}
            className="is-open"
            onNavigate={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
