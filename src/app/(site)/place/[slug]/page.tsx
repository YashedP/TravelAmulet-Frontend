import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PlacePage } from '@/components/travel/place'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import { getPlacePage } from '@/lib/api/travel-server'
import { buildPageMetadata } from '@/lib/metadata'
import { shortName } from '@/lib/travel/format'
import { firstSentence, introduction, shorten } from '@/lib/travel/passage'
import { paramMonth, paramText } from '@/lib/travel/routes'

type Props = PageProps<'/place/[slug]'>

/** The same call for the title and the page, so the API is asked once. */
async function read({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const answerId = paramText(query.answer)
  return {
    page: await getPlacePage(slug, answerId),
    answerId,
    month: paramMonth(query.month),
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page } = await read(props)
  if (!page) return { title: 'We have no page for this place' }
  const { id, country } = page.place
  const name = shortName(page.place.name)
  const first = introduction(name, page.passages)
  return buildPageMetadata({
    title: country && country !== name ? `${name}, ${country}` : name,
    description: first ? shorten(first, 160) : siteConfig.description,
    path: frontendPaths.place(id),
  })
}

// No loading.tsx here: it would send 200 before we know that the place exists.
export default async function PlaceRoute(props: Props) {
  const { page, answerId, month } = await read(props)
  if (!page) notFound()
  const first = introduction(shortName(page.place.name), page.passages)
  return (
    <PlacePage
      page={page}
      sentence={first && firstSentence(first)}
      answerId={answerId}
      asked={month}
    />
  )
}
