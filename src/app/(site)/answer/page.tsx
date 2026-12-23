import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { V1Answer } from '@/components/directions/v1/answer'
import { V1Unanswered } from '@/components/directions/v1/unanswered'
import { V2Answer } from '@/components/directions/v2/answer'
import { V2Unanswered } from '@/components/directions/v2/unanswered'
import { V3Answer } from '@/components/directions/v3/answer'
import { V3Unanswered } from '@/components/directions/v3/unanswered'
import { getAnswer } from '@/fixtures/travel'
import {
  paramText,
  parseAnswerState,
  parseVersion,
  travelPaths,
} from '@/lib/travel/routes'

const views = {
  '1': { Answer: V1Answer, Unanswered: V1Unanswered },
  '2': { Answer: V2Answer, Unanswered: V2Unanswered },
  '3': { Answer: V3Answer, Unanswered: V3Unanswered },
}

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
  const version = parseVersion(params.v)
  const { Answer, Unanswered } = views[version]
  const answer = getAnswer(paramText(params.q))
  const state = parseAnswerState(params.state)
  if (answer)
    return (
      <Answer key={`${answer.id}-${state}`} answer={answer} state={state} />
    )
  const question = paramText(params.ask)
  if (question) return <Unanswered key={question} question={question} />
  redirect(travelPaths.home(version))
}
