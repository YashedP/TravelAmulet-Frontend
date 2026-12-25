'use client'

import {
  createContext,
  use,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import type { ApiAnswer } from '@/lib/api/travel-types'
import { formatAnswered } from '@/lib/travel/format'
import { useHydrated } from '@/lib/use-hydrated'

import { AskBox } from './ask'
import { CopyButton, LinkField, useCopyLink } from './copy-link'
import { SaveButton, SavedLink, useSaveTrip } from './save-trip'

/** From here on a question is set smaller, and folded after three lines. */
export const longFrom = 90

const DraftContext = createContext<{
  /** The words in the open box; null while it is closed. */
  draft: string | null
  setDraft: (draft: string | null) => void
}>({ draft: null, setDraft: () => {} })

/**
 * Keeps the changed words while the page below replaces its parts, as when the
 * answer arrives. Another question starts without them.
 */
export function QuestionScope({
  of,
  children,
}: {
  /** What the address asks. */
  of: string
  children: ReactNode
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [last, setLast] = useState(of)
  if (last !== of) {
    setLast(of)
    setDraft(null)
  }
  return <DraftContext value={{ draft, setDraft }}>{children}</DraftContext>
}

/**
 * The question at the top of its answer, and the box that opens in its place
 * with the same words. Nothing is sent, and nothing below changes, before Ask.
 */
export function QuestionHead({
  question,
  children = question,
  widest,
  failed = false,
  again,
  answer,
  savable = false,
  say = () => {},
}: {
  question: string
  /** The question in pieces, when some of them are links. */
  children?: ReactNode
  /** The same question with the longest month name in it. */
  widest?: string
  /** There is no answer to read, so the box is open and stays open. */
  failed?: boolean
  /** Asks the same words again; without it they keep the answer they have. */
  again?: () => void
  /** The finished answer, whose link can be copied. */
  answer?: ApiAnswer
  /** The page has a place for Save. Only a written answer can be kept. */
  savable?: boolean
  /** Tells a screen reader that the link was copied, or the trip saved. */
  say?: (note: string) => void
}) {
  const { draft, setDraft } = use(DraftContext)
  const opener = useRef<HTMLButtonElement>(null)
  const closed = useRef(false)
  const link = useCopyLink(answer, say)
  const save = useSaveTrip(answer, savable, say)
  // the server does not know the visitor's time zone
  const local = useHydrated()
  const open = failed || draft !== null
  const close = () => {
    closed.current = true
    setDraft(null)
  }
  useEffect(() => {
    // the box took its focus with it
    if (!open && closed.current) opener.current?.focus()
    closed.current = false
  }, [open])

  if (open)
    return (
      <div className="ta-change">
        <h1 className="sr-only">{question}</h1>
        <OpenBox grab={!failed}>
          <AskBox
            label="Your question"
            value={draft ?? question}
            onChange={setDraft}
            same={question}
            onSame={failed ? again : close}
            onCancel={failed ? undefined : close}
          />
        </OpenBox>
      </div>
    )
  return (
    <Heading
      question={question}
      widest={widest}
      saves={savable && save.state !== 'closed'}
      action={
        <>
          <button
            type="button"
            className="ta-back"
            ref={opener}
            onClick={() => setDraft(question)}
          >
            Change question
          </button>
          <CopyButton {...link} />
          {savable && (
            <SaveButton
              {...save}
              press={() => {
                link.forget()
                save.press()
              }}
            />
          )}
        </>
      }
      note={
        <>
          {/* one line, whatever it says, so nothing below it moves */}
          <span className="ta-age">
            {link.until ??
              (save.state === 'saved' ? (
                <SavedLink />
              ) : (
                local && answer && formatAnswered(answer.created_at)
              ))}
          </span>
          {save.refusal && (
            <span className="ta-refused" role="alert">
              {save.refusal} {save.full && <SavedLink />}
            </span>
          )}
          {link.address && <LinkField address={link.address} />}
        </>
      }
    >
      {children}
    </Heading>
  )
}

/** Puts the cursor behind the last word of a box that was just opened. */
function OpenBox({ grab, children }: { grab: boolean; children: ReactNode }) {
  const holder = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const field = holder.current?.querySelector('textarea')
    if (!grab || !field) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [grab])
  return <div ref={holder}>{children}</div>
}

function Heading({
  question,
  widest,
  saves,
  action,
  note,
  children,
}: {
  question: string
  widest?: string
  /** Save stands in the row too, which is then full on a phone. */
  saves: boolean
  action: ReactNode
  /** After the buttons: how old the answer is, how long its link works, or where it is saved. */
  note: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const words = useRef<HTMLSpanElement>(null)
  const [whole, setWhole] = useState(false)
  const [cut, setCut] = useState(false)
  // The server cannot see whether words are cut. It keeps the button's place,
  // which then stays, so nothing below it moves.
  const hydrated = useHydrated()
  const [fromServer] = useState(!hydrated)
  const long = question.length > longFrom
  const folded = long && !whole
  useLayoutEffect(() => {
    const text = words.current
    if (!text || !folded) return
    const look = () => setCut(text.scrollHeight > text.clientHeight + 1)
    look()
    const watch = new ResizeObserver(look)
    watch.observe(text)
    return () => watch.disconnect()
  }, [folded])
  return (
    <>
      <h1
        id={id}
        className="ta-question"
        data-long={long || undefined}
        data-folded={folded || undefined}
        data-widest={widest}
        onFocus={(event) => {
          // a phrase on a folded line can be reached with Tab
          if (event.target !== event.currentTarget && folded && cut)
            setWhole(event.target.matches(':focus-visible'))
        }}
      >
        <span ref={words}>{children}</span>
      </h1>
      <div className="ta-question-foot" data-saves={saves || undefined}>
        {action}
        {long && (fromServer || cut || whole) && (
          <button
            type="button"
            className="ta-back"
            data-idle={(!cut && !whole) || undefined}
            aria-expanded={whole}
            aria-controls={id}
            onClick={() => setWhole(!whole)}
          >
            {whole ? 'Show less' : 'Show the whole question'}
          </button>
        )}
        {note}
      </div>
    </>
  )
}
