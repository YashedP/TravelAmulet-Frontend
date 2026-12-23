import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Answer } from '@/components/travel/answer'
import {
  AnswerLoading,
  AnswerRateLimited,
  RetryAnswer,
  Unanswered,
} from '@/components/travel/answer-states'
import { getAnswer } from '@/fixtures/travel'
import { paramText, parseAnswerState, travelPaths } from '@/lib/travel/routes'

export async function generateMetadata({
  searchParams,
}: PageProps<'/answer'>): Promise<Metadata> {
  const { q, ask } = await searchParams
  const question = getAnswer(paramText(q))?.question ?? paramText(ask)
  return { title: question ?? 'Answer', robots: { index: false } }
}

export default async function AnswerPage({
  searchParams,
}: PageProps<'/answer'>) {
  const params = await searchParams
  const answer = getAnswer(paramText(params.q))
  const state = parseAnswerState(params.state)
  if (answer) {
    const { id, question } = answer
    if (state === 'loading') return <AnswerLoading question={question} />
    if (state === 'error') return <RetryAnswer question={question} id={id} />
    if (state === 'rate-limited')
      return <AnswerRateLimited question={question} />
    return <Answer key={`${id}-${state}`} answer={answer} state={state} />
  }
  const question = paramText(params.ask)
  if (question) return <Unanswered key={question} question={question} />
  redirect(travelPaths.home)
}
