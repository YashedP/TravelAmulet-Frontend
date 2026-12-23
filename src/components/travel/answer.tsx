'use client'

import Link from 'next/link'
import { useState } from 'react'

import type { Answer as AnswerData } from '@/fixtures/travel'
import { answerLimit } from '@/fixtures/travel'
import { formatTime, monthLabel } from '@/lib/travel/format'
import { travelPaths, type AnswerState } from '@/lib/travel/routes'
import { useAnswerStream } from '@/lib/travel/use-answer-stream'

import { AnswerTable } from './answer-table'
import { CiteLink } from './cite-link'
import { Notice } from './notice'
import { SaveTrip } from './save-trip'
import { SourcePanel, type OpenSource } from './source-panel'

type Shown = Extract<
  AnswerState,
  'complete' | 'streaming' | 'search-only' | 'limited'
>

export function Answer({
  answer,
  state,
  saved = false,
}: {
  answer: AnswerData
  state: Shown
  /** Opened from saved trips: it is kept already. */
  saved?: boolean
}) {
  const searchOnly = state === 'search-only' || state === 'limited'
  const stream = useAnswerStream(answer, state === 'streaming')
  const [month, setMonth] = useState<number | null>(answer.month)
  const [need, setNeed] = useState<string | null>(null)
  const [source, setSource] = useState<OpenSource | null>(null)
  const open = (next: OpenSource) =>
    setSource(source?.key === next.key ? null : next)
  const asked = answer.month === null ? null : monthLabel(answer.month)
  // the question follows the month being looked at
  const now = (text: string) =>
    asked && month !== null ? text.replace(asked, monthLabel(month)) : text

  return (
    <>
      <h1 className="ta-question">
        {searchOnly
          ? answer.question
          : answer.phrases.map((phrase) =>
              phrase.need ? (
                <a
                  key={phrase.text}
                  href={`#need-${phrase.need}`}
                  className="ta-phrase"
                  aria-current={need === phrase.need ? 'true' : undefined}
                  onClick={(event) => {
                    event.preventDefault()
                    setNeed(need === phrase.need ? null : phrase.need!)
                  }}
                >
                  {now(phrase.text)}
                </a>
              ) : (
                <span key={phrase.text}>{phrase.text}</span>
              ),
            )}
      </h1>
      {state === 'search-only' && (
        <Notice title="Written answers are unavailable right now.">
          These are the places and passages that match best.
        </Notice>
      )}
      {state === 'limited' && (
        <Notice title="Today’s limit for written answers is reached.">
          These are search results only. Written answers return at{' '}
          {formatTime(answerLimit.resetsAt)}.
        </Notice>
      )}
      <p className="ta-status" role="status">
        {stream.phase === 'searching' && 'Reading the travel guide'}
      </p>
      {!searchOnly && stream.lead.length > 0 && (
        <p className="ta-lead">
          {stream.lead.map((segment, index) =>
            segment.cite ? (
              <CiteLink
                key={index}
                className="ta-claim"
                cite={segment.cite}
                active={source?.key === `lead-${index}`}
                onPick={() =>
                  open({
                    key: `lead-${index}`,
                    claim: segment.text,
                    cite: segment.cite!,
                  })
                }
              >
                {segment.text}
              </CiteLink>
            ) : (
              <span key={index}>{segment.text}</span>
            ),
          )}
        </p>
      )}
      {(searchOnly || stream.phase === 'done') && (
        <div className="ta-actions">
          {!searchOnly && !saved && <SaveTrip answer={answer.id} />}
          <Link href={travelPaths.home}>Ask another question</Link>
        </div>
      )}
      {month !== answer.month && (
        <p className="ta-note">
          Temperatures are for {monthLabel(month)}.
          {asked && ` The answer was written for ${asked}.`}
          <button
            type="button"
            className="ta-back"
            onClick={() => setMonth(answer.month)}
          >
            Back to {asked ?? 'the whole year'}
          </button>
        </p>
      )}
      <AnswerTable
        answer={answer}
        searchOnly={searchOnly}
        written={stream.claims}
        month={month}
        setMonth={setMonth}
        need={need}
        setNeed={setNeed}
        open={source?.key ?? null}
        onOpen={open}
      />
      {!searchOnly && stream.phase === 'done' && answer.notChecked && (
        <p className="ta-note">
          <span>
            <b>Not checked:</b> {answer.notChecked}
          </span>
        </p>
      )}
      <SourcePanel source={source} onClose={() => setSource(null)} />
    </>
  )
}
