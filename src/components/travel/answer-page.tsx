'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { siteConfig } from '@/config/site'
import { isApiProblemError } from '@/lib/api/problem'
import {
  answerQueryKeys,
  askedAnswerOptions,
  keptAnswerOptions,
} from '@/lib/api/travel'
import type { ApiAnswer } from '@/lib/api/travel-types'
import { paramText, travelPaths } from '@/lib/travel/routes'

import { Answer } from './answer'
import {
  AnswerError,
  AnswerExpired,
  AnswerLoading,
  AnswerRateLimited,
  AskFirst,
  QuestionRefused,
  readingAnswer,
  Unanswered,
} from './answer-states'
import { progress, slowAfter } from './progress'
import { QuestionScope } from './question-head'
import { noteAsked, takeAsked } from './use-ask'

/** An answer that the website's server read, and the id it was asked by. */
type ReadAnswer = { id: string; answer: ApiAnswer }

/**
 * `?q=` asks the question. Once the answer is whole its id joins the address,
 * so a reload or a shared link reads it instead of asking again. When it is
 * no longer kept, the question waits in the box until somebody presses Ask.
 */
export function AnswerPage({ read }: { read?: ReadAnswer }) {
  const [note, say] = useState('')
  const { of, status, page } = useAnswer(say, read)
  return (
    <>
      {/* one element for as long as the page lives: a screen reader reads a
          change of its text, and often skips an element that is new */}
      <p className="sr-only" role="status">
        {note || status}
      </p>
      <QuestionScope of={of}>{page}</QuestionScope>
    </>
  )
}

/**
 * Somebody who asked starts reading at the question. The heading is replaced
 * as the answer arrives, so the focus follows it, unless they moved it.
 */
function useFocusOnQuestion(question: string | undefined, settled: boolean) {
  const following = useRef(false)
  useLayoutEffect(() => {
    const asked = takeAsked(question)
    if (asked) following.current = true
    if (!following.current) return
    if (asked || document.activeElement === document.body) {
      const heading = document.querySelector<HTMLElement>('main h1')
      if (heading) {
        heading.tabIndex = -1
        heading.focus({ preventScroll: true })
      }
    }
    if (settled) following.current = false
  })
}

/** Whether the question being searched for takes longer than usual. */
function useSlow(question: string | undefined) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (question === undefined) return
    const timer = setTimeout(() => setSlow(true), slowAfter)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [question])
  return slow
}

function useAnswer(say: (note: string) => void, read?: ReadAnswer) {
  const params = useSearchParams()
  const question = paramText(params.get('q'))
  const id = paramText(params.get('id'))
  return { of: question ?? id ?? '', ...useAnswerOf(question, id, say, read) }
}

function useAnswerOf(
  question: string | undefined,
  id: string | undefined,
  say: (note: string) => void,
  read: ReadAnswer | undefined,
): {
  /** What a screen reader is told. A problem has an alert of its own. */
  status: string
  page: ReactNode
} {
  const kept = useQuery({
    ...keptAnswerOptions(id ?? '', read?.id === id ? read?.answer : undefined),
    enabled: !!id,
  })
  const gone = isApiProblemError(kept.error) && kept.error.status === 404
  const asking = Boolean(question) && !id
  const asked = useQuery({
    ...askedAnswerOptions(question ?? ''),
    enabled: asking,
  })
  const { data: view, error, refetch } = asking ? asked : kept
  const slow = useSlow(
    asking && asked.isFetching && (!view || view.stage === 'searching')
      ? question
      : undefined,
  )
  const client = useQueryClient()
  const router = useRouter()
  const again = () => {
    // the pressed button goes, so the focus moves to the question
    const text = question ?? view?.answer.question
    if (text) noteAsked(text)
    if (view?.stage !== 'done' || !text) return void refetch()
    // this one is finished and kept, so only a new question finds more
    client.removeQueries({ queryKey: answerQueryKeys.asked(text) })
    router.push(travelPaths.ask(text))
  }
  const doneId = asking && view?.stage === 'done' ? view.answer.id : undefined

  useEffect(() => {
    if (doneId)
      window.history.replaceState(
        null,
        '',
        travelPaths.answer(doneId, question),
      )
  }, [doneId, question])

  // opened by its id alone, the address did not say what was asked
  const untold = question ? undefined : view?.answer.question
  useEffect(() => {
    if (untold) document.title = `${untold} | ${siteConfig.name}`
  }, [untold])
  useFocusOnQuestion(question, Boolean(error) || view?.stage === 'done')

  if (!question && !id) return quiet(<AskFirst />)
  if (gone) return quiet(<AnswerExpired id={id} question={question} />)
  if (error && !(asking ? asked : kept).isFetching) {
    const problem = isApiProblemError(error) ? error : undefined
    if (question && problem?.status === 422)
      return quiet(
        <QuestionRefused
          question={question}
          message={problem.fields?.question ?? problem.message}
        />,
      )
    if (question && problem?.status === 429)
      return quiet(
        <AnswerRateLimited
          key={asked.errorUpdatedAt}
          question={question}
          at={asked.errorUpdatedAt}
          retryAfter={problem.response?.headers.get('retry-after') ?? null}
          retry={again}
        />,
      )
    return quiet(
      <AnswerError question={question} code={problem?.code} retry={again} />,
    )
  }
  // the table of a written answer stands before its places are known
  if (
    !view ||
    (view.stage === 'searching' && view.answer.mode === 'search_only')
  )
    return {
      status: asking ? progress(view, slow) : readingAnswer,
      page: (
        <AnswerLoading
          kept={!asking}
          slow={slow}
          question={view?.answer.question ?? question}
          written={!view && siteConfig.writtenAnswers}
        />
      ),
    }
  if (
    view.answer.outcome === 'no_information' &&
    view.answer.places.length === 0
  )
    return {
      status: progress(view),
      page: <Unanswered answer={view.answer} again={again} />,
    }
  return {
    status: progress(view, slow),
    page: (
      <Answer
        key={view.answer.id}
        view={view}
        slow={slow}
        again={again}
        say={say}
      />
    ),
  }
}

/** The page's shape while the page itself is on its way. The address knows the question already. */
export function AnswerComing() {
  const params = useSearchParams()
  return (
    <AnswerLoading
      question={paramText(params.get('q'))}
      kept={params.has('id')}
    />
  )
}

const quiet = (page: ReactNode) => ({ status: '', page })
