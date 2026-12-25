import type { Metadata } from 'next'

import { AnswerPage } from '@/components/travel/answer-page'
import { getAnswer } from '@/lib/api/travel-server'
import { paramText } from '@/lib/travel/routes'

/**
 * The finished answer an address names. The website's server reads it, so it
 * stands in the page's first paint. Without one the browser reads it, and says
 * what is wrong. A question alone is never asked from here.
 */
async function answerIn(searchParams: PageProps<'/answer'>['searchParams']) {
  const id = paramText((await searchParams).id)
  const answer = id === undefined ? undefined : await getAnswer(id)
  return id !== undefined && answer ? { id, answer } : undefined
}

export async function generateMetadata({
  searchParams,
}: PageProps<'/answer'>): Promise<Metadata> {
  const question =
    paramText((await searchParams).q) ??
    (await answerIn(searchParams))?.answer.question
  return { title: question ?? 'Answer', robots: { index: false } }
}

export default async function AnswerRoute({
  searchParams,
}: PageProps<'/answer'>) {
  return <AnswerPage read={await answerIn(searchParams)} />
}
