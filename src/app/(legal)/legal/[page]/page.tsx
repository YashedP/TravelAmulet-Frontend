import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { LegalPageView } from '@/components/content/legal-page-view'
import { frontendPaths } from '@/config/paths'
import { getLegalPage } from '@/lib/api/content'
import { hasProblemCode } from '@/lib/api/problem'
import { buildPageMetadata, metadataOf } from '@/lib/metadata'

const descriptions: Record<string, string> = {
  terms: 'What you can expect from TravelAmulet, and what it expects from you.',
  privacy: 'What TravelAmulet stores, for how long, and who else sees it.',
  cookies: 'The cookies TravelAmulet sets, and what each is for.',
}

type LegalPageProps = {
  params: Promise<{
    page: string
  }>
}

export async function generateMetadata({
  params,
}: LegalPageProps): Promise<Metadata> {
  return metadataOf(async () => {
    const { page } = await params
    const legalPage = await getLegalPageOrNotFound(page)

    return buildPageMetadata({
      title: legalPage.title,
      description: descriptions[page] ?? legalPage.title,
      path: frontendPaths.legalPage(page),
    })
  })
}

export default async function LegalPage({ params }: LegalPageProps) {
  const { page } = await params
  const legalPage = await getLegalPageOrNotFound(page)

  return <LegalPageView page={legalPage} />
}

async function getLegalPageOrNotFound(page: string) {
  try {
    return await getLegalPage(page)
  } catch (error) {
    if (hasProblemCode(error, 'legal_page_not_found')) {
      notFound()
    }

    throw error
  }
}
