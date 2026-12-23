import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { frontendPaths } from '@/config/paths'
import type { DocsResponse } from '@/lib/api/types'
import { ContentBreadcrumbs } from './content-breadcrumbs'
import { docsPageHref } from './content-utils'
import { DocsToc } from './docs-toc'
import { ProseContent } from './prose-content'

export function DocsPageView({ docs }: { docs: DocsResponse }) {
  const currentPath = docs.page.slug
  return (
    <div className="dgrid">
      <article id="doc">
        <div className="dcrumbs">
          <ContentBreadcrumbs
            items={[
              currentPath
                ? { label: 'Docs', href: frontendPaths.docs }
                : { label: 'Docs' },
              ...(currentPath ? [{ label: docs.page.title }] : []),
            ]}
          />
        </div>
        <header className="dhead">
          <h1>{docs.page.title}</h1>
          {docs.page.description ? <p>{docs.page.description}</p> : null}
        </header>
        <ProseContent html={docs.page.html_content ?? ''} />
        <DocsPager prev_page={docs.prev_page} next_page={docs.next_page} />
      </article>
      <DocsToc headings={docs.page.headings ?? []} />
    </div>
  )
}

function DocsPager({
  prev_page: previous,
  next_page: next,
}: Pick<DocsResponse, 'prev_page' | 'next_page'>) {
  if (!previous && !next) return null
  return (
    <nav className="pager" aria-label="Documentation pagination">
      {previous ? (
        <Link href={docsPageHref(previous)}>
          <span className="small">
            <ChevronLeft aria-hidden="true" />
            Previous
          </span>
          <b>{previous.title}</b>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={docsPageHref(next)} className="next">
          <span className="small">
            Next
            <ChevronRight aria-hidden="true" />
          </span>
          <b>{next.title}</b>
        </Link>
      ) : null}
    </nav>
  )
}
