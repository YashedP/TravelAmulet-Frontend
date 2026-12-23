import { Suspense, type ReactNode } from 'react'
import { DocsLoading } from '@/components/content/docs-page-states'
import { DocsFrame } from '@/components/content/docs-frame'
import { serverConfig } from '@/config/server'
import { siteConfig } from '@/config/site'
import { getDocsPage } from '@/lib/api/content'

async function DocsLayoutContent({ children }: { children: ReactNode }) {
  // Navigation is shared across articles. A failed tree request must still let
  // the article's error boundary offer its retry action.
  const docs = await getDocsPage().catch(() => null)
  return (
    <DocsFrame
      tree={docs?.tree}
      defaultPath={docs?.page.slug}
      appName={siteConfig.name}
      supportEmail={siteConfig.supportEmail}
      apiDocsUrl={new URL('/docs/api/', serverConfig.apiOrigin).toString()}
    >
      {children}
    </DocsFrame>
  )
}

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <DocsFrame
          appName={siteConfig.name}
          supportEmail={siteConfig.supportEmail}
          apiDocsUrl={new URL('/docs/api/', serverConfig.apiOrigin).toString()}
          loading
        >
          <DocsLoading />
        </DocsFrame>
      }
    >
      <DocsLayoutContent>{children}</DocsLayoutContent>
    </Suspense>
  )
}
