import type { Metadata } from 'next'
import { unstable_rethrow } from 'next/navigation'

import { siteConfig } from '@/config/site'

type PageMetadataInput = {
  title: string
  description: string
  path?: string
}

/** The picture that a shared link shows. design/social-image.ts draws it. */
export const socialImage = {
  url: '/opengraph-image.png',
  width: 1200,
  height: 630,
  alt: 'TravelAmulet: ask in plain English where to go. The usual daytime highs of five cities, month by month.',
}

export function buildPageMetadata({
  title,
  description,
  path = '/',
}: PageMetadataInput): Metadata {
  const url = new URL(path, siteConfig.url).toString()

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      type: 'website',
      images: [socialImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [socialImage],
    },
  }
}

/**
 * What a page is called when its words come from the API. When they cannot be
 * read the page says so, and without this it would have no title at all.
 */
export async function metadataOf(read: () => Promise<Metadata>) {
  try {
    return await read()
  } catch (error) {
    // a page that does not exist says that itself
    unstable_rethrow(error)
    return { title: 'This page could not be loaded' }
  }
}
