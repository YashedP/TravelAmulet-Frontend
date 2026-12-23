'use client'

import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'

import { getPassage, type Citation } from '@/fixtures/travel'
import { useNarrow } from '@/lib/use-narrow'
import { formatDay, splitQuote } from '@/lib/travel/format'

/** One opened source: which sentence was pressed, and the words behind it. */
export type OpenSource = { key: string; claim: string; cite: Citation }

/**
 * The source of the pressed sentence, opened at its paragraph with the exact
 * quoted words marked. On a wide window it is a panel over the year, so no
 * sentence moves or is covered, and pressing another sentence turns it to that
 * source. On a phone it is a sheet.
 */
export function SourcePanel({
  source,
  onClose,
}: {
  source: OpenSource | null
  onClose: () => void
}) {
  const narrow = useNarrow()
  return (
    <Dialog.Root
      open={source !== null}
      onOpenChange={(open) => !open && onClose()}
      modal={narrow}
    >
      <Dialog.Portal>
        {narrow && <Dialog.Overlay className="ta-veil" />}
        <Dialog.Content
          className="ta-source"
          aria-describedby={undefined}
          // beside the answer the reader stays in the answer
          onOpenAutoFocus={(event) => !narrow && event.preventDefault()}
          onInteractOutside={(event) => !narrow && event.preventDefault()}
        >
          {source && <Source source={source} />}
          <Dialog.Close className="ta-close" aria-label="Close source">
            <X aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Source({ source: { claim, cite } }: { source: OpenSource }) {
  const passage = getPassage(cite.passage)
  const { before, quote, after } = splitQuote(passage.text, cite.quote)
  const wiki = passage.source === 'wikivoyage'
  return (
    <div className="ta-source-body" aria-live="polite">
      <Dialog.Title className="ta-h">{passage.article}</Dialog.Title>
      <p>{passage.section}</p>
      <blockquote cite={passage.url}>
        {before}
        {/* the key draws the marker again for every sentence pressed */}
        {quote && (
          <mark className="ta-mark ta-draw" key={`${cite.passage}${quote}`}>
            {quote}
          </mark>
        )}
        {after}
      </blockquote>
      <p className="ta-supports">
        Supports: <span>{claim}</span>
      </p>
      <p>
        <a href={passage.url}>
          {wiki ? 'Open on Wikivoyage' : 'Open the advisory'}
        </a>
        , {wiki ? 'edited' : 'issued'} {formatDay(passage.revisedAt)}
      </p>
    </div>
  )
}
