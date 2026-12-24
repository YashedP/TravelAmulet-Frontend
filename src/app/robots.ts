import type { MetadataRoute } from 'next'

import { siteConfig } from '@/config/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // each visit to an answer's address asks the question again
      disallow: ['/answer', '/app', '/auth'],
    },
    sitemap: new URL('/sitemap.xml', siteConfig.url).toString(),
  }
}
