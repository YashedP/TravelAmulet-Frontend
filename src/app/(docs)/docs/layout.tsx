import { Suspense, type ReactNode } from 'react'

import { DocsLoading } from '@/components/content/docs-loading'
import { DocsNavigation } from '@/components/content/docs-navigation'
import { Shell } from '@/components/travel/shell'
import { getDocsPage } from '@/lib/api/content'

async function DocsLayoutContent({ children }: { children: ReactNode }) {
  // The list is shared by every page. Without it the page still loads, or
  // offers its own retry.
  const docs = await getDocsPage().catch(() => null)
  return (
    <>
      {docs && <DocsNavigation tree={docs.tree} defaultPath={docs.page.slug} />}
      <div className="ta-docs-body">{children}</div>
    </>
  )
}

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <div className="ta-docs">
        <Suspense fallback={<DocsLoading />}>
          <DocsLayoutContent>{children}</DocsLayoutContent>
        </Suspense>
      </div>
    </Shell>
  )
}
