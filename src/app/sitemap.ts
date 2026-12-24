import type { MetadataRoute } from 'next'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { getDocsPage } from '@/lib/api/content'
import type { DocPage } from '@/lib/api/types'

export const dynamic = 'force-dynamic'

const staticRoutes = [
  frontendPaths.home,
  frontendPaths.how,
  frontendPaths.changes,
  frontendPaths.credits,
  frontendPaths.docs,
  frontendPaths.legalPage('terms'),
  frontendPaths.legalPage('privacy'),
  frontendPaths.legalPage('cookies'),
] as const

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const docs = await getDocsPage().catch(() => null)
  const routes = new Set<string>([
    ...staticRoutes,
    ...(docs ? collectDocRoutes(docs.tree) : []),
  ])

  return Array.from(routes).map((path) => ({
    url: new URL(path, siteConfig.url).toString(),
  }))
}

function collectDocRoutes(page: DocPage): string[] {
  return [
    ...(page.slug ? [frontendPaths.docsPage(page.slug)] : []),
    ...(page.children ?? []).flatMap(collectDocRoutes),
  ]
}
