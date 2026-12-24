import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PlacePage } from '@/components/travel/place'
import { frontendPaths } from '@/config/paths'
import { getPlacePage } from '@/lib/api/travel-server'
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
  const { id, name, country } = page.place
  return {
    title: country && country !== name ? `${name}, ${country}` : name,
    description: page.passages[0]?.text.slice(0, 160),
    alternates: { canonical: frontendPaths.place(id) },
  }
}

// No loading.tsx here: it would send 200 before we know that the place exists.
export default async function PlaceRoute(props: Props) {
  const { page, answerId, month } = await read(props)
  if (!page) notFound()
  return <PlacePage page={page} answerId={answerId} month={month} />
}
