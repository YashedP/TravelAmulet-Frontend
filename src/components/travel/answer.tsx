'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'

import type { AnswerView } from '@/lib/api/travel'
import { formatLocalTime, monthLabel } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

import { AnswerTable } from './answer-table'
import { CiteLink } from './cite-link'
import { Matches } from './matches'
import { Notice } from './notice'
import { SaveTrip } from './save-trip'
import { SourcePanel, type OpenSource } from './source-panel'

const plural = (count: number) => (count === 1 ? '1 place' : `${count} places`)

/** What a screen reader is told, once for each step and not for each claim. */
function progress({ stage, answer }: AnswerView) {
  const found = plural(answer.places.length)
  if (stage === 'writing' && answer.mode === 'written')
    return `Found ${found}. Writing the answer.`
  if (stage === 'done' && answer.outcome === 'no_information')
    return `I don’t have good information on that. Search found ${found}.`
  if (stage === 'done')
    return answer.mode === 'written'
      ? `The answer is ready, with ${found}.`
      : `Found ${found}.`
  return ''
}

/** Why there is no written text above the places. */
function SearchOnlyNotice({ answer }: { answer: AnswerView['answer'] }) {
  const { reason, resets_at: resets } = answer
  if (answer.outcome === 'no_information')
    return (
      <Notice title="I don’t have good information on that.">
        {answer.not_checked} These are the closest places that search found.
      </Notice>
    )
  const back = resets
    ? ` Written answers return at ${formatLocalTime(resets)}.`
    : ''
  if (reason === 'daily_limit')
    return (
      <Notice title="Today’s limit for written answers is reached.">
        These are the closest matches in the travel guide.{back}
      </Notice>
    )
  if (reason === 'visitor_limit')
    return (
      <Notice title="You have used today’s written answers.">
        These are the closest matches in the travel guide.{back}
      </Notice>
    )
  return (
    <Notice title="Written answers are not available yet.">
      These are the closest matches in the travel guide. Search cannot check a
      budget, a date or safety, so read before you choose.
    </Notice>
  )
}

/** An answer with places, whole or still arriving. */
export function Answer({
  view,
  again,
  saved = false,
}: {
  view: AnswerView
  /** Asks the question again, when its answer was cut off. */
  again?: () => void
  /** Opened from saved trips: it is kept already. */
  saved?: boolean
}) {
  const { answer, stage } = view
  // a model wrote, but too little of it held to show any
  const unsupported = answer.outcome === 'no_information'
  const written = answer.mode === 'written' && !unsupported
  const asked = answer.month === null ? null : answer.month - 1
  const [month, setMonth] = useState<number | null>(asked)
  const [need, setNeed] = useState<string | null>(null)
  const [source, setSource] = useState<OpenSource | null>(null)
  const open = (next: OpenSource) =>
    setSource(source?.key === next.key ? null : next)
  const askedName = asked === null ? null : monthLabel(asked)
  // the question follows the month being looked at
  const now = (text: string) =>
    askedName && month !== null
      ? text.replace(askedName, monthLabel(month))
      : text
  const otherMonth =
    `Temperatures are for ${monthLabel(month)}.` +
    (askedName
      ? written
        ? ` The answer was written for ${askedName}.`
        : ` You asked about ${askedName}.`
      : '')

  return (
    <>
      <h1
        className="ta-question"
        data-widest={
          written && askedName && answer.phrases.length > 0
            ? answer.phrases
                .map(({ text }) => text.replace(askedName, 'September'))
                .join('')
            : undefined
        }
      >
        <span>
          {written && answer.phrases.length > 0
            ? answer.phrases.map(({ text, need_id: id }, index) =>
                id ? (
                  <a
                    key={index}
                    href={`#need-${id}`}
                    className="ta-phrase"
                    aria-current={need === id ? 'true' : undefined}
                    onClick={(event) => {
                      event.preventDefault()
                      setNeed(need === id ? null : id)
                    }}
                  >
                    {now(text)}
                  </a>
                ) : (
                  <span key={index}>{text}</span>
                ),
              )
            : answer.question}
        </span>
      </h1>
      <p className="sr-only" role="status">
        {month === asked ? progress(view) : otherMonth}
      </p>
      {stage === 'cut-off' ? (
        <Notice
          alert
          title="The connection broke before the answer was finished."
          action={
            again && (
              <button type="button" className="ta-button" onClick={again}>
                Ask again
              </button>
            )
          }
        >
          These are the places that were found.
        </Notice>
      ) : (
        !written && <SearchOnlyNotice answer={answer} />
      )}
      {written && stage === 'writing' && answer.lead.length === 0 && (
        <p className="ta-status" aria-hidden="true">
          Writing the answer
        </p>
      )}
      {written && answer.lead.length > 0 && (
        <p className="ta-lead">
          {answer.lead.map(({ index, text, cite }): ReactNode => {
            const passage = cite && answer.passages[cite.passage_id]
            if (!cite || !passage) return <span key={index}>{text}</span>
            const key = `lead-${index}`
            return (
              <CiteLink
                key={index}
                href={passage.url}
                active={source?.key === key}
                onPick={(from, keyboard) =>
                  open({ key, claim: text, cite, passage, from, keyboard })
                }
              >
                {text}
              </CiteLink>
            )
          })}
        </p>
      )}
      {stage !== 'writing' && (
        <div className="ta-actions">
          {written && !saved && <SaveTrip answerId={answer.id} />}
          <Link href={travelPaths.home}>Ask another question</Link>
          {answer.cached && (
            <span>
              Answered at {formatLocalTime(answer.created_at)}, for the same
              question
            </span>
          )}
        </div>
      )}
      {written ? (
        <AnswerTable
          answer={answer}
          done={stage === 'done'}
          month={month}
          setMonth={setMonth}
          asked={asked}
          need={need}
          setNeed={setNeed}
          open={source?.key ?? null}
          onOpen={open}
        />
      ) : (
        <Matches
          answer={answer}
          month={month}
          setMonth={setMonth}
          asked={asked}
        />
      )}
      {!unsupported && stage === 'done' && answer.not_checked && (
        <p className="ta-note">
          <span>
            <b>Not checked:</b> {answer.not_checked}
          </span>
        </p>
      )}
      <SourcePanel
        source={written ? source : null}
        onClose={() => setSource(null)}
      />
    </>
  )
}
