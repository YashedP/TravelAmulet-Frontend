import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { V1Place } from '@/components/directions/v1/place'
import { V2Place } from '@/components/directions/v2/place'
import { V3Place } from '@/components/directions/v3/place'
import { answerForPlace, findPlace } from '@/fixtures/travel'
import { paramText, parseVersion } from '@/lib/travel/routes'

const views = { '1': V1Place, '2': V2Place, '3': V3Place }

export async function generateMetadata({
  params,
}: PageProps<'/place/[slug]'>): Promise<Metadata> {
  const place = findPlace((await params).slug)
  return place ? { title: `${place.name}, ${place.country}` } : {}
}

export default async function PlacePage({
  params,
  searchParams,
}: PageProps<'/place/[slug]'>) {
  const place = findPlace((await params).slug)
  if (!place) notFound()
  const { v, q } = await searchParams
  const answer = answerForPlace(place.slug, paramText(q))
  if (!answer) notFound()
  const View = views[parseVersion(v)]
  return <View place={place} answer={answer} />
}
