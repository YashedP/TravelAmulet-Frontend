import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PlacePage } from '@/components/travel/place'
import { answerForPlace, findPlace } from '@/fixtures/travel'
import { paramText } from '@/lib/travel/routes'

export async function generateMetadata({
  params,
}: PageProps<'/place/[slug]'>): Promise<Metadata> {
  const place = findPlace((await params).slug)
  if (!place) return {}
  return {
    title: place.region ? `${place.name}, ${place.country}` : place.name,
  }
}

export default async function PlaceRoute({
  params,
  searchParams,
}: PageProps<'/place/[slug]'>) {
  const place = findPlace((await params).slug)
  if (!place) notFound()
  const { q } = await searchParams
  return (
    <PlacePage
      place={place}
      answer={answerForPlace(place.slug, paramText(q))}
    />
  )
}
