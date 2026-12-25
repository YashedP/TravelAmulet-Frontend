'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { siteConfig } from '@/config/site'
import type { ApiAnswer } from '@/lib/api/travel-types'
import { clearAnswerToSave, isAnswerToSave } from '@/lib/auth/routes'
import {
  formatCountdown,
  formatLocalTime,
  withWidest,
} from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { AnswerTable, Wait } from './answer-table'
import { Ask } from './ask'
import { LeadRoom, Step } from './lead'
import { PartOfSearch, Suggestion } from './matches'
import { Notice } from './notice'
import { noVerdict, searching, whyNothing } from './progress'
import { QuestionHead } from './question-head'
import { Questions } from './questions'

/** A table of nothing, as wide and as high as most answers are. */
const unknown: ApiAnswer = {
  id: '',
  question: '',
  mode: 'written',
  reason: null,
  resets_at: null,
  month: null,
  phrases: [],
  needs: ['warm', 'first', 'second', 'third'].map((id) => ({
    id,
    label: '',
    kind: id === 'warm' ? 'weather' : 'guide',
  })),
  created_at: '',
  outcome: 'answered',
  places: [],
  passages: {},
  lead: [],
  claims: [],
  not_checked: null,
}
const nothing = () => {}

export const readingAnswer = 'Loading the answer'

/**
 * Before anything has come back: the shape of the page that will stand here,
 * without its words, so that nothing moves when they come. Only a written
 * answer has room for its opening paragraph.
 */
export function AnswerLoading({
  question,
  written = siteConfig.writtenAnswers,
  kept = false,
  slow = false,
}: {
  question?: string
  written?: boolean
  /** The answer is there already and is only read, so nothing is searched. */
  kept?: boolean
  slow?: boolean
}) {
  const step = <Step>{kept ? readingAnswer : searching(slow, written)}</Step>
  return (
    <>
      {question ? (
        <QuestionHead
          question={question}
          savable={written}
          // the month's name gets this room as soon as the answer starts
          widest={
            written && question.length <= 90 ? withWidest(question) : undefined
          }
        />
      ) : (
        <>
          <div className="ta-wait ta-wait-title" aria-hidden="true" />
          <div className="ta-wait-foot" />
        </>
      )}
      {written ? (
        <>
          <LeadRoom whole={false}>{step}</LeadRoom>
          <div inert aria-hidden="true">
            <AnswerTable
              answer={unknown}
              stage="searching"
              month={null}
              setMonth={nothing}
              asked={null}
              need={null}
              setNeed={nothing}
              open={null}
              onOpen={nothing}
            />
          </div>
        </>
      ) : (
        <>
          <div className="ta-matches-top" data-wait="true">
            <div className="ta-found">
              <p>{step}</p>
            </div>
            <div className="ta-matches-head" />
          </div>
          <div className="ta-matches" aria-hidden="true">
            <WaitingMatches />
          </div>
        </>
      )}
    </>
  )
}

function WaitingMatches() {
  return Array.from({ length: 5 }, (_, row) => (
    <div key={row}>
      <Wait lines={2} />
      <Wait lines={4} />
      <div className="ta-wait ta-wait-strip" />
    </div>
  ))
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
  search_unavailable: {
    title: 'Search does not work right now.',
    advice: 'Try again in a minute.',
  },
  internal_error: {
    title: 'Something went wrong on our side.',
    advice: 'Trying again may work.',
  },
  // the request itself failed
  network_error: {
    title: 'We could not reach our server.',
    advice: 'Check your connection, then try again.',
  },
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
  const [left, setLeft] = useState(seconds)
  const ready = left === 0
  useEffect(() => {
    // rounded up, so it never ends before the question is allowed
    const count = () =>
      setLeft(Math.max(0, Math.ceil((free - Date.now()) / 1000)))
    count()
    const timer = setInterval(count, 250)
    return () => clearInterval(timer)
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
            {ready ? 'Ask again' : `Ask again in ${formatCountdown(left)}`}
          </button>
        }
      >
        {/* the button counts every second, and this is read out twice at most */}
        {ready ? (
          'You can ask again now.'
        ) : (
          <span className="sr-only">
            You can ask again at {formatLocalTime(free + 59_000)}.
          </span>
        )}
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
      <Suggestion answer={answer} />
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
export function AnswerExpired({
  id,
  question,
}: {
  id?: string
  question?: string
}) {
  // somebody signed in to save it, and it ran out meanwhile
  const [unsaved] = useState(() => isAnswerToSave(id))
  useEffect(() => {
    if (unsaved) clearAnswerToSave()
  }, [unsaved])
  return (
    <>
      <h1 className="ta-question">This answer is no longer kept</h1>
      <p className="ta-lead">
        {unsaved && 'It could not be saved. '}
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
