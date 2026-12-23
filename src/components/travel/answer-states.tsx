'use client'

import Link from 'next/link'

import { questionLimit } from '@/fixtures/travel'
import { formatTime } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { Ask } from './ask'
import { Notice } from './notice'
import { Questions } from './questions'

/** Before anything has come back: the table's own shape, without words. */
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
  retry,
}: {
  question?: string
  retry: () => void
}) {
  return (
    <>
      {question && <h1 className="ta-question">{question}</h1>}
      <Notice
        alert
        title="The answer could not be loaded."
        action={
          <button type="button" className="ta-button" onClick={retry}>
            Try again
          </button>
        }
      >
        Your question is still here.
      </Notice>
    </>
  )
}

export function AnswerRateLimited({ question }: { question: string }) {
  return (
    <>
      <h1 className="ta-question">{question}</h1>
      <Notice title="Too many questions in a short time.">
        You can ask again at {formatTime(questionLimit.retryAt)}. Your saved
        trips and the place pages still work.
      </Notice>
    </>
  )
}

export function Unanswered({ question }: { question: string }) {
  return (
    <>
      <h1 className="ta-question">{question}</h1>
      <p className="ta-lead">
        <b>I don’t have good information on that.</b> No passage in the travel
        guide comes close enough to answer it, so I won’t guess.
      </p>
      <div className="ta-lone">
        <Ask placeholder="Ask about another place" />
        <Questions title="Questions the guide can answer" />
      </div>
    </>
  )
}

/** The page asks for a fresh answer by loading itself again. */
export function RetryAnswer({
  question,
  id,
}: {
  question: string
  id: string
}) {
  return (
    <AnswerError
      question={question}
      retry={() => window.location.assign(travelPaths.answer(id))}
    />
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
