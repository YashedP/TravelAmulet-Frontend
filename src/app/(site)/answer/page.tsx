import type { Metadata } from 'next'

import { AnswerPage } from '@/components/travel/answer-page'
import { paramText } from '@/lib/travel/routes'

export async function generateMetadata({
  searchParams,
}: PageProps<'/answer'>): Promise<Metadata> {
  const { q } = await searchParams
  return { title: paramText(q) ?? 'Answer', robots: { index: false } }
}

export default function AnswerRoute() {
  return <AnswerPage />
}
