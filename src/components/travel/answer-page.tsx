'use client'

import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

import { isApiProblemError } from '@/lib/api/problem'
import { askedAnswerOptions, keptAnswerOptions } from '@/lib/api/travel'
import { paramText, travelPaths } from '@/lib/travel/routes'

import { Answer } from './answer'
import {
  AnswerError,
  AnswerExpired,
  AnswerLoading,
  AnswerRateLimited,
  AskFirst,
  QuestionRefused,
  Unanswered,
} from './answer-states'

/**
 * `?q=` asks the question. Once the answer is whole its id joins the address,
 * so a reload or a shared link reads it instead of asking again. When it is
 * no longer kept, the question is asked again.
 */
export function AnswerPage() {
  const params = useSearchParams()
  const question = paramText(params.get('q'))
  const id = paramText(params.get('id'))
  const kept = useQuery({ ...keptAnswerOptions(id ?? ''), enabled: !!id })
  const gone = isApiProblemError(kept.error) && kept.error.status === 404
  const asking = Boolean(question) && (!id || gone)
  const asked = useQuery({
    ...askedAnswerOptions(question ?? ''),
    enabled: asking,
  })
  const { data: view, error, refetch } = asking ? asked : kept
  const again = () => void refetch()
  const doneId = asking && view?.stage === 'done' ? view.answer.id : undefined

  useEffect(() => {
    if (doneId)
      window.history.replaceState(
        null,
        '',
        travelPaths.answer(doneId, question),
      )
  }, [doneId, question])

  if (!question && !id) return <AskFirst />
  if (!asking && gone) return <AnswerExpired />
  if (error && !(asking ? asked : kept).isFetching) {
    const problem = isApiProblemError(error) ? error : undefined
    if (question && problem?.status === 422)
      return (
        <QuestionRefused
          question={question}
          message={problem.fields?.question ?? problem.message}
        />
      )
    if (question && problem?.status === 429)
      return (
        <AnswerRateLimited
          key={asked.errorUpdatedAt}
          question={question}
          at={asked.errorUpdatedAt}
          retryAfter={problem.response?.headers.get('retry-after') ?? null}
          retry={again}
        />
      )
    return (
      <AnswerError
        question={question}
        cutOff={problem?.code === 'answer_cut_off'}
        retry={again}
      />
    )
  }
  if (!view || view.stage === 'searching')
    return <AnswerLoading question={view?.answer.question ?? question} />
  if (
    view.answer.outcome === 'no_information' &&
    view.answer.places.length === 0
  )
    return <Unanswered answer={view.answer} />
  return <Answer key={view.answer.id} view={view} again={again} />
}
