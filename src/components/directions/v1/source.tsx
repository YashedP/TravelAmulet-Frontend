import type { ReactNode } from 'react'

import { CiteLink } from '@/components/directions/cite-link'
import { getPassage, type Citation } from '@/fixtures/travel'
import { formatDay, splitQuote } from '@/lib/travel/format'

/** A sentence that shows its source when pressed. */
export function V1Claim({
  cite,
  active,
  onPick,
  chip = true,
  children,
}: {
  cite: Citation
  active: boolean
  onPick: () => void
  chip?: boolean
  children: ReactNode
}) {
  return (
    <CiteLink cite={cite} className="v1-claim" active={active} onPick={onPick}>
      {children}
      {chip && (
        <>
          {' '}
          <span className="v1-chip">{getPassage(cite.passage).section}</span>
        </>
      )}
    </CiteLink>
  )
}

/**
 * The source, opened at the paragraph. The marker is drawn along the quoted
 * words each time another sentence is picked: the key restarts it.
 */
export function V1Sheet({ cite }: { cite: Citation }) {
  const passage = getPassage(cite.passage)
  const { before, quote, after } = splitQuote(passage.text, cite.quote)
  const wiki = passage.source === 'wikivoyage'
  return (
    <article className="v1-sheet" aria-label={`Source: ${passage.article}`}>
      <h3>{passage.article}</h3>
      <p>{passage.section}</p>
      <blockquote cite={passage.url}>
        {before}
        <mark className="v1-mark v1-draw" key={cite.quote}>
          {quote}
        </mark>
        {after}
      </blockquote>
      <footer>
        <a href={passage.url}>
          {wiki ? 'Open on Wikivoyage' : 'Open the advisory'}
        </a>
        <span>
          {wiki ? 'Edited' : 'Issued'} {formatDay(passage.revisedAt)}
        </span>
      </footer>
    </article>
  )
}
