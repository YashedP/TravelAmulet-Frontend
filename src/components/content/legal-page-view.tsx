import type { LegalPage } from '@/lib/api/types'
import { splitLegalHtml } from './content-utils'

export function LegalPageView({ page }: { page: LegalPage }) {
  const { introduction, sections } = splitLegalHtml(page.html_content)
  return (
    <article className="doc">
      <header className="head">
        <div>
          <h1>{page.title}</h1>
          <p className="small">Last updated: {page.last_updated}</p>
        </div>
      </header>
      {introduction && (
        <div
          className="intro"
          dangerouslySetInnerHTML={{ __html: introduction }}
        />
      )}
      {sections.length > 0 && (
        <div className="blk clauses">
          {sections.map((section, index) => (
            <section className="clause" key={index}>
              <div
                className="clause-heading"
                dangerouslySetInnerHTML={{ __html: section.heading }}
              />
              <div dangerouslySetInnerHTML={{ __html: section.body }} />
            </section>
          ))}
        </div>
      )}
    </article>
  )
}
