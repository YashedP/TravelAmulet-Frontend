'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import type { ApiAnswer } from '@/lib/api/travel-types'
import { formatLocalTime } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { Ask } from './ask'
import { PartOfSearch } from './matches'
import { Notice } from './notice'
import { noVerdict, whyNothing } from './progress'
import { QuestionHead } from './question-head'
import { Questions } from './questions'
import { noteAsked } from './use-ask'

/** Before anything has come back: the page's own shape, without words. */
export function AnswerLoading({ question }: { question?: string }) {
  return (
    <>
      {question ? (
        <QuestionHead question={question} />
      ) : (
        <div className="ta-wait ta-wait-title" aria-hidden="true" />
      )}
      {/* the page's own status says it to a screen reader */}
      <p className="ta-status" aria-hidden="true">
        Reading the travel guide
      </p>
      <div className="ta-skeleton" aria-hidden="true">
        {[0, 1, 2, 3].map((row) => (
          <div key={row}>
            <div className="ta-wait" />
            <div className="ta-wait" />
            <div className="ta-wait ta-wait-strip" />
          </div>
        ))}
      </div>
    </>
  )
}

/** What went wrong, by the API's code. Only a broken connection is called one. */
const failures: Record<string, { title: string; advice?: string }> = {
  answer_cut_off: {
    title: 'The connection broke before any place was found.',
  },
  search_timeout: {
    title: 'The search took too long.',
    advice: 'Trying again usually works.',
  },
  search_unavailable: { title: 'Search does not work right now.' },
  internal_error: { title: 'Something went wrong on our side.' },
}

export function AnswerError({
  question,
  code = '',
  retry,
}: {
  question?: string
  code?: string
  retry: () => void
}) {
  const { title, advice } = failures[code] ?? {
    title: 'The answer could not be loaded.',
  }
  return (
    <>
      {question ? (
        <QuestionHead question={question} failed again={retry} />
      ) : (
        <h1 className="ta-question">Something went wrong</h1>
      )}
      <Notice
        alert
        title={title}
        action={
          <button type="button" className="ta-button" onClick={retry}>
            Try again
          </button>
        }
      >
        {advice}
      </Notice>
    </>
  )
}

/** Any page whose data could not be read. */
export function PageError({ retry }: { retry: () => void }) {
  return (
    <>
      <h1 className="ta-question">This page could not be loaded</h1>
      <Notice
        alert
        title="Our server did not answer."
        action={
          <button type="button" className="ta-button" onClick={retry}>
            Try again
          </button>
        }
      >
        It is usually back within a minute.
      </Notice>
    </>
  )
}

export function AnswerRateLimited({
  question,
  at,
  retryAfter,
  retry,
}: {
  question: string
  /** When the question was refused. */
  at: number
  /** The reply's own header, in seconds. */
  retryAfter: string | null
  retry: () => void
}) {
  // one question a minute comes back, so that is the wait when none is named
  const seconds = Number(retryAfter) > 0 ? Number(retryAfter) : 60
  const free = at + seconds * 1000
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), free - Date.now())
    return () => clearTimeout(timer)
  }, [free])
  return (
    <>
      <QuestionHead question={question} failed again={retry} />
      <Notice
        alert
        title="Too many questions in a short time."
        action={
          <button
            type="button"
            className="ta-button"
            disabled={!ready}
            onClick={retry}
          >
            Ask again
          </button>
        }
      >
        {ready
          ? 'You can ask again now.'
          : `You can ask again at ${formatLocalTime(free + 59_000)}. The place pages still work.`}
      </Notice>
    </>
  )
}

/** The API would not take the question. It is there to be changed. */
export function QuestionRefused({
  question,
  message,
}: {
  question: string
  message: string
}) {
  return (
    <>
      <h1 className="ta-question">Change your question</h1>
      <div className="ta-lone">
        <Ask start={question} error={message} />
      </div>
    </>
  )
}

export function Unanswered({
  answer,
  again,
}: {
  answer: ApiAnswer
  again: () => void
}) {
  const { suggested_question: suggestion } = answer
  const verdict = noVerdict(answer)
  return (
    <>
      <QuestionHead question={answer.question} failed />
      <p className="ta-lead">
        {verdict && <b>{verdict}</b>} {whyNothing(answer)}
      </p>
      {answer.partial && (
        <div className="ta-found">
          <PartOfSearch again={again} />
        </div>
      )}
      {suggestion && (
        <p className="ta-suggestion">
          Did you mean{' '}
          <Link
            prefetch={false}
            href={travelPaths.ask(suggestion)}
            onNavigate={() => noteAsked(suggestion)}
          >
            “{suggestion}”
          </Link>
          ?
        </p>
      )}
      <div className="ta-lone">
        <Questions title="Questions the guide can answer" />
      </div>
    </>
  )
}

/**
 * A link to an answer that is gone. Asking again costs whoever opened it, so
 * its question waits in the box. A link without one has an empty box.
 */
export function AnswerExpired({ question }: { question?: string }) {
  return (
    <>
      <h1 className="ta-question">This answer is no longer kept</h1>
      <p className="ta-lead">
        Answers are kept for three days. Ask again for a fresh one.
      </p>
      <div className="ta-lone">
        <Ask start={question} />
      </div>
    </>
  )
}

export function AskFirst() {
  return (
    <>
      <h1 className="ta-question">Ask a question first</h1>
      <div className="ta-lone">
        <Ask />
        <Questions title="Try one of these" />
      </div>
    </>
  )
}

export function MissingPlace() {
  return (
    <>
      <h1 className="ta-question">We have no page for this place</h1>
      <p className="ta-lead">Ask where to go instead.</p>
      <div className="ta-lone">
        <Ask />
      </div>
    </>
  )
}

export function MissingPage() {
  return (
    <>
      <h1 className="ta-question">Page not found</h1>
      <p className="ta-lead">The page you are looking for does not exist.</p>
      <p className="ta-actions">
        <Link href={travelPaths.home}>Back to the question box</Link>
      </p>
    </>
  )
}
