'use client'

import Link from 'next/link'
import { Fragment } from 'react'
import { PressLink, usePressNavigation } from '@/components/press-link'
import { siteConfig } from '@/config/site'
import type { DocPage } from '@/lib/api/types'
import { cn } from '@/lib/utils'
import { docPageChildren, docsPageHref } from './content-utils'

type DocsSidebarProps = {
  tree: DocPage
  currentPath: string
  apiDocsUrl: string
  className?: string
  onNavigate?: () => void
}

export function DocsSidebar({
  tree,
  currentPath,
  apiDocsUrl,
  className,
  onNavigate,
}: DocsSidebarProps) {
  const { current, open } = usePressNavigation(currentPath)
  // the phone's drawer closes on the click, so it opens the page then too
  const link = { current, opensOnPress: !onNavigate, onOpen: open }
  return (
    <aside
      className={cn('side', className)}
      aria-label="Documentation navigation"
      onClick={
        onNavigate
          ? (event) => {
              if ((event.target as Element).closest('a')) onNavigate()
            }
          : undefined
      }
    >
      <div className="group">Docs</div>
      <DocsNavItems
        pages={docPageChildren(tree).filter(
          (page) => docPageChildren(page).length === 0,
        )}
        {...link}
      />
      {docPageChildren(tree)
        .filter((page) => docPageChildren(page).length > 0)
        .map((group) => (
          <Fragment key={group.slug}>
            <div className="group">
              <PressLink
                className="glink"
                href={docsPageHref(group)}
                current={group.slug === current}
                opensOnPress={!onNavigate}
                onOpen={() => open(docsPageHref(group), group.slug)}
              >
                {group.title}
              </PressLink>
            </div>
            <DocsNavItems pages={docPageChildren(group)} {...link} />
          </Fragment>
        ))}
      <div className="group">Legal</div>
      {[
        ['Terms of Service', '/legal/terms'],
        ['Privacy Policy', '/legal/privacy'],
        ['Cookie Policy', '/legal/cookies'],
      ].map(([label, href]) => (
        <PressLink
          key={href}
          href={href}
          className="item"
          current={href === current}
          opensOnPress={!onNavigate}
          onOpen={() => open(href)}
        >
          {label}
        </PressLink>
      ))}
      <div className="spacer" />
      <Link href="/" className="item">
        Home
      </Link>
      <a href={apiDocsUrl} className="item">
        API Documentation
      </a>
      <a href={siteConfig.links.issues} className="item">
        Report a problem
      </a>
    </aside>
  )
}

function DocsNavItems({
  pages,
  ...link
}: {
  pages: DocPage[]
  current: string
  opensOnPress: boolean
  onOpen: (href: string, name: string) => void
}) {
  return pages.map((page) => (
    <div key={page.slug || page.title} className="docs-nav-item">
      <PressLink
        href={docsPageHref(page)}
        current={page.slug === link.current}
        opensOnPress={link.opensOnPress}
        onOpen={() => link.onOpen(docsPageHref(page), page.slug)}
        className="item"
      >
        {page.title}
      </PressLink>
      {docPageChildren(page).length > 0 && (
        <div className="docs-nested">
          <DocsNavItems pages={docPageChildren(page)} {...link} />
        </div>
      )}
    </div>
  ))
}
