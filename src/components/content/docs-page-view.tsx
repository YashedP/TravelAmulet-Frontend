import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { buildApiBrowserUrl } from '@/lib/api/client'
import type { DocsResponse } from '@/lib/api/types'
import { docsPageHref } from './content-utils'
import { DocsToc } from './docs-toc'
import { ProseContent } from './prose-content'

export function DocsPageView({ docs }: { docs: DocsResponse }) {
  const { page, prev_page: previous, next_page: next } = docs
  return (
    <>
      <h1 className="ta-question">{page.title}</h1>
      {page.description ? <p className="ta-lead">{page.description}</p> : null}
      <div className="ta-docs-page">
        <article>
          <ProseContent html={page.html_content ?? ''} />
          {(previous || next) && (
            <nav className="ta-docs-pager" aria-label="Previous and next page">
              {previous && (
                <Link href={docsPageHref(previous)}>
                  <span>
                    <ChevronLeft aria-hidden="true" />
                    Previous
                  </span>
                  <b>{previous.title}</b>
                </Link>
              )}
              {next && (
                <Link href={docsPageHref(next)} className="ta-docs-next">
                  <span>
                    Next
                    <ChevronRight aria-hidden="true" />
                  </span>
                  <b>{next.title}</b>
                </Link>
              )}
            </nav>
          )}
        </article>
        <aside className="ta-docs-aside">
          <DocsToc headings={page.headings ?? []} />
          <p className="ta-actions">
            <a href={buildApiBrowserUrl('/docs/api/')}>API reference</a>
          </p>
        </aside>
      </div>
    </>
  )
}
