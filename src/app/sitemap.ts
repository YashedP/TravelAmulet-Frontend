import type { MetadataRoute } from 'next'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { getDocsPage } from '@/lib/api/content'
import { getFeaturedPlaces } from '@/lib/api/travel-server'
import type { DocPage } from '@/lib/api/types'
import { travelPaths } from '@/lib/travel/routes'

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
  // the map is worth having without the pages the API could not name
  const [docs, places] = await Promise.all([
    getDocsPage().catch(() => null),
    getFeaturedPlaces().catch(() => []),
  ])
  const routes = new Set<string>([
    ...staticRoutes,
    ...places.map(({ id }) => travelPaths.place(id)),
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
