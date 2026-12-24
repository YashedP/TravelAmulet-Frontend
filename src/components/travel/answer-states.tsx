'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import type { ApiAnswer } from '@/lib/api/travel-types'
import { formatLocalTime } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { Ask } from './ask'
import { Notice } from './notice'
import { Questions } from './questions'

/** Before anything has come back: the page's own shape, without words. */
export function AnswerLoading({ question }: { question?: string }) {
  return (
    <>
      {question ? (
        <h1 className="ta-question">{question}</h1>
      ) : (
        <div className="ta-wait ta-wait-title" aria-hidden="true" />
      )}
      <p className="ta-status" role="status">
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

export function AnswerError({
  question,
  cutOff = false,
  retry,
}: {
  question?: string
  /** The connection broke, rather than the search. */
  cutOff?: boolean
  retry: () => void
}) {
  return (
    <>
      <h1 className="ta-question">{question ?? 'Something went wrong'}</h1>
      <Notice
        alert
        title={
          cutOff
            ? 'The connection broke before any place was found.'
            : 'The answer could not be loaded.'
        }
        action={
          <button type="button" className="ta-button" onClick={retry}>
            Try again
          </button>
        }
      >
        {question && 'Your question is still here.'}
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
        title="The travel guide did not answer."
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
      <h1 className="ta-question">{question}</h1>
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
        <Ask placeholder="" start={question} error={message} />
      </div>
    </>
  )
}

/** The API says why in a sentence. Answers from before it did have none. */
export function Unanswered({ answer }: { answer: ApiAnswer }) {
  return (
    <>
      <h1 className="ta-question">{answer.question}</h1>
      <p className="ta-lead" role="status">
        <b>I don’t have good information on that.</b>{' '}
        {answer.not_checked ??
          'No passage in the travel guide comes close enough to answer it, so I won’t guess.'}
      </p>
      <div className="ta-lone">
        <Ask placeholder="Ask about another place" />
        <Questions title="Questions the guide can answer" />
      </div>
    </>
  )
}

/** A link to an answer that is gone, without the question to ask again. */
export function AnswerExpired() {
  return (
    <>
      <h1 className="ta-question">This answer is no longer kept</h1>
      <p className="ta-lead">
        Answers are kept for three days. Ask the question again to get a fresh
        one.
      </p>
      <div className="ta-lone">
        <Ask placeholder="Ask your question" />
      </div>
    </>
  )
}

export function AskFirst() {
  return (
    <>
      <h1 className="ta-question">Ask a question first</h1>
      <div className="ta-lone">
        <Ask placeholder="Where do you want to go?" />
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
        <Ask placeholder="Where do you want to go?" />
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
