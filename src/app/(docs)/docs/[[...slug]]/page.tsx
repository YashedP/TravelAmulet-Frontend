import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { DocsPageView } from '@/components/content/docs-page-view'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { getDocsPage } from '@/lib/api/content'
import { hasProblemCode } from '@/lib/api/problem'
import { buildPageMetadata, metadataOf } from '@/lib/metadata'

type DocsPageProps = {
  params: Promise<{
    slug?: string[]
  }>
}

export async function generateMetadata({
  params,
}: DocsPageProps): Promise<Metadata> {
  return metadataOf(async () => {
    const docsPath = await docsPathFromParams(params)
    const docs = await getDocsPageOrNotFound(docsPath)

    return buildPageMetadata({
      title: `${docs.page.title} - Docs`,
      description: docs.page.description || siteConfig.description,
      path: docsPath ? frontendPaths.docsPage(docsPath) : frontendPaths.docs,
    })
  })
}

export default async function DocsPage({ params }: DocsPageProps) {
  const docsPath = await docsPathFromParams(params)
  const docs = await getDocsPageOrNotFound(docsPath)
  return <DocsPageView docs={docs} />
}

async function docsPathFromParams(params: DocsPageProps['params']) {
  const { slug } = await params
  return slug?.map(decodeURIComponent).join('/')
}

async function getDocsPageOrNotFound(path?: string) {
  try {
    return await getDocsPage(path)
  } catch (error) {
    if (hasProblemCode(error, 'docs_page_not_found')) {
      notFound()
    }

    throw error
  }
}
