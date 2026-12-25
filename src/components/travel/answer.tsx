'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import type { AnswerView } from '@/lib/api/travel'
import { monthLabel } from '@/lib/travel/format'

import { AnswerTable } from './answer-table'
import { AskSomethingElse } from './ask'
import { CiteLink } from './cite-link'
import { LeadRoom, Step } from './lead'
import { Matches } from './matches'
import { Notice } from './notice'
import { useKeptPlaces } from './order'
import { searching } from './progress'
import { QuestionHead } from './question-head'
import { SourcePanel, type OpenSource } from './source-panel'

const steps: Partial<Record<AnswerView['stage'], string>> = {
  checking: 'Found in the guide. Checking which of these fit your question.',
  writing: 'Writing the answer',
}

/** An answer with places, whole or still arriving. */
export function Answer({
  view,
  slow = false,
  again,
  say,
  head,
}: {
  view: AnswerView
  /** The search takes longer than usual. */
  slow?: boolean
  /** Asks the question again, when its answer was cut off. */
  again?: () => void
  /** Tells a screen reader that another month is shown; empty for the asked one. */
  say: (note: string) => void
  /** A saved trip has a heading of its own around the question. */
  head?: (question: ReactNode, widest: string | undefined) => ReactNode
}) {
  const { answer, stage } = view
  // a model wrote, but too little of it held to show any
  const unsupported = answer.outcome === 'no_information'
  const written = answer.mode === 'written' && !unsupported
  const ended = stage === 'done' || stage === 'cut-off'
  const asked = answer.month === null ? null : answer.month - 1
  const page = useRef<HTMLDivElement>(null)
  useKeptPlaces(page, { written, on: !!view.candidates })
  const [month, choose] = useState<number | null>(asked)
  useEffect(() => () => say(''), [say])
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
  const setMonth = (next: number | null) => {
    choose(next)
    say(
      next === asked
        ? ''
        : `Temperatures are for ${monthLabel(next)}.` +
            (askedName
              ? written
                ? ` The answer was written for ${askedName}.`
                : ` You asked about ${askedName}.`
              : ''),
    )
  }

  const widest =
    written && askedName && answer.phrases.length > 0
      ? answer.phrases
          .map(({ text }) => text.replace(askedName, 'September'))
          .join('')
      : undefined
  const question =
    written && answer.phrases.length > 0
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
      : answer.question

  return (
    <>
      {head ? (
        head(question, widest)
      ) : (
        <QuestionHead
          question={answer.question}
          failed={stage === 'cut-off'}
          again={again}
          answer={stage === 'done' ? answer : undefined}
          savable={written && stage !== 'cut-off'}
          say={say}
          widest={widest}
        >
          {question}
        </QuestionHead>
      )}
      {stage === 'cut-off' && (
        <Notice
          alert
          title={
            view.failed
              ? 'Something went wrong on our side before the answer was finished.'
              : 'The connection broke before the answer was finished.'
          }
          action={
            again && (
              <button type="button" className="ta-button" onClick={again}>
                Ask again
              </button>
            )
          }
        />
      )}
      {written && (
        <LeadRoom
          whole={stage === 'done' || answer.claims.length > 0}
          stay={!!view.candidates}
        >
          {answer.lead.length === 0 && !ended && (
            <Step>
              {stage === 'searching' ? searching(slow, true) : steps[stage]}
            </Step>
          )}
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
        </LeadRoom>
      )}
      <div ref={page}>
        {written ? (
          <AnswerTable
            answer={answer}
            candidates={view.candidates}
            stage={stage}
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
            again={again}
          />
        )}
      </div>
      {written && stage === 'done' && answer.not_checked && (
        <p className="ta-note">
          <span>
            <b>Not checked:</b> {answer.not_checked}
          </span>
        </p>
      )}
      {ended && <AskSomethingElse />}
      <SourcePanel
        source={written ? source : null}
        onClose={() => setSource(null)}
      />
    </>
  )
}
