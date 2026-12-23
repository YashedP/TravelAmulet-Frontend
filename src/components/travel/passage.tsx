'use client'

import { useId, useState, type ReactNode } from 'react'

import type { ApiCite, ApiPassage } from '@/lib/api/travel-types'
import { formatDay } from '@/lib/travel/format'
import {
  isLong,
  passageLines,
  type PassageLine,
  type PassagePiece,
} from '@/lib/travel/passage'

/** A passage's own paragraphs and lists, with cited words marked. */
export function PassageText({
  text,
  cites,
  mark,
}: {
  text: string
  cites?: readonly ApiCite[]
  mark?: (words: string, key: number) => ReactNode
}) {
  const pieces = (all: PassagePiece[]) =>
    all.map((piece, index) =>
      piece.marked && mark ? mark(piece.text, index) : piece.text,
    )
  // neighbouring list items make one list
  const groups: PassageLine[][] = []
  for (const line of passageLines(text, mark ? cites : [])) {
    const last = groups.at(-1)
    if (line.kind === 'item' && last?.[0]?.kind === 'item') last.push(line)
    else groups.push([line])
  }
  return groups.map((lines, index) => {
    const first = lines[0]!
    if (first.kind === 'item')
      return (
        <ul key={index}>
          {lines.map((line, at) => (
            <li key={at}>{pieces(line.pieces)}</li>
          ))}
        </ul>
      )
    if (first.kind === 'heading')
      return (
        <p key={index}>
          <b>{pieces(first.pieces)}</b>
        </p>
      )
    return <p key={index}>{pieces(first.pieces)}</p>
  })
}

/** Folds a long passage after some lines. The rest is one press away. */
export function Foldable({
  text,
  open: startOpen = false,
  name,
  children,
}: {
  text: string
  open?: boolean
  /** Which passage, for those who hear the button without seeing the text. */
  name: string
  children: ReactNode
}) {
  const id = useId()
  const [open, setOpen] = useState(startOpen)
  if (!isLong(text)) return <div className="ta-passage">{children}</div>
  return (
    <>
      <div
        className="ta-passage"
        id={id}
        data-folded={open ? undefined : 'true'}
      >
        {children}
      </div>
      <button
        type="button"
        className="ta-back"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Show less' : 'Show the whole passage'}
        <span className="sr-only">: {name}</span>
      </button>
    </>
  )
}

export function PassageLink({ passage }: { passage: ApiPassage }) {
  const wiki = passage.source === 'wikivoyage'
  return (
    <>
      <a href={passage.url}>
        {wiki ? 'Open on Wikivoyage' : 'Open the advisory'}
      </a>
      , {wiki ? 'edited' : 'issued'} {formatDay(passage.revised_at)}
    </>
  )
}
