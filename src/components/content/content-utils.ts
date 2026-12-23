import { frontendPaths } from '@/config/paths'
import type { DocPage } from '@/lib/api/types'

export function docsPageHref(page: Pick<DocPage, 'slug'>) {
  return page.slug ? frontendPaths.docsPage(page.slug) : frontendPaths.docs
}

export function docPageChildren(page: DocPage) {
  return page.children ?? []
}

// The backend renders each policy as introductory HTML followed by h2 sections.
// Keep each fragment verbatim while placing the heading beside its section text.
export function splitLegalHtml(html: string) {
  const headings = Array.from(html.matchAll(/<h2\b[^>]*>[\s\S]*?<\/h2>/gi))
  return {
    introduction: html.slice(0, headings[0]?.index ?? html.length),
    sections: headings.map((heading, index) => ({
      heading: heading[0],
      body: html.slice(
        heading.index! + heading[0].length,
        headings[index + 1]?.index ?? html.length,
      ),
    })),
  }
}
