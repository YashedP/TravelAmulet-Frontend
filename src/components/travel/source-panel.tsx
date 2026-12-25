'use client'

import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'

import type { ApiCite, ApiPassage } from '@/lib/api/travel-types'
import { useNarrow } from '@/lib/use-narrow'
import { sectionLabel } from '@/lib/travel/format'

import { PassageLink, PassageText } from './passage'

/** One opened source: which sentence was pressed, and the words behind it. */
export type OpenSource = {
  key: string
  claim: string
  cite: ApiCite
  passage: ApiPassage
  /** The sentence itself, which gets the focus back. */
  from: HTMLElement
  /** Opened from the keyboard, so the focus goes to the panel. */
  keyboard: boolean
  /** The sentence stands in the year's column, where the panel opens. */
  inYear?: boolean
}

/** The marker crosses the words as a hand would: longer for more of them. */
const drawTime = (words: string) =>
  Math.min(700, Math.max(280, words.length * 12))

/**
 * The source of the pressed sentence, opened at its paragraph with the exact
 * quoted words marked. On a wide window it is a panel over the year, so no
 * sentence moves or is covered, and pressing another sentence turns it to that
 * source. For a sentence about the weather it stands beside the year instead.
 * On a phone it is a sheet.
 */
export function SourcePanel({
  source,
  onClose,
}: {
  source: OpenSource | null
  onClose: () => void
}) {
  const narrow = useNarrow()
  const from = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (source) from.current = source.from
  }, [source])
  // The page beside the panel is in use, so on a wide window Tab goes on from
  // the last control to what follows the sentence, and back to the sentence.
  const leave = (event: KeyboardEvent<HTMLElement>) => {
    if (narrow || event.key !== 'Tab') return
    // the dialog would lead back to its first control
    event.stopPropagation()
    const stops = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('a, button'),
    ]
    const end = event.shiftKey ? stops[0] : stops.at(-1)
    if (document.activeElement !== end) return
    from.current?.focus({ preventScroll: true })
    if (event.shiftKey) event.preventDefault()
  }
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
          data-beside={source?.inYear || undefined}
          aria-describedby={undefined}
          // a pointer beside the answer stays in the answer
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (narrow || source?.keyboard)
              (event.currentTarget as HTMLElement)
                .querySelector<HTMLElement>('.ta-close')
                ?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            from.current?.focus({ preventScroll: true })
          }}
          onInteractOutside={(event) => !narrow && event.preventDefault()}
        >
          <div onKeyDown={leave}>
            {source && <Source key={source.key} source={source} />}
            <Dialog.Close className="ta-close" aria-label="Close source">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Source({
  source: { claim, cite, passage, keyboard },
}: {
  source: OpenSource
}) {
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const panel = body.current?.closest<HTMLElement>('.ta-source')
    if (!panel) return
    // a long passage opens at its marked words
    const mark = panel.querySelector('mark')
    const over =
      mark &&
      mark.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom
    panel.scrollTop = 0
    if (mark && over && over > -40)
      panel.scrollTop = mark.offsetTop - panel.clientHeight / 3
    // another sentence pressed by keyboard while the panel is open
    if (keyboard && !panel.contains(document.activeElement))
      panel.querySelector<HTMLElement>('.ta-close')?.focus()
  }, [keyboard])
  return (
    <div className="ta-source-body" ref={body}>
      <Dialog.Title className="ta-h">{passage.article}</Dialog.Title>
      <p>{sectionLabel(passage.section)}</p>
      <blockquote cite={passage.url} className="ta-passage">
        <PassageText
          text={passage.text}
          cites={[cite]}
          mark={(words, key) => (
            <mark
              className="ta-mark ta-draw"
              key={key}
              style={
                { '--ta-draw': `${drawTime(cite.quote)}ms` } as CSSProperties
              }
            >
              {words}
            </mark>
          )}
        />
      </blockquote>
      <p className="ta-supports">Supports the sentence “{claim}”</p>
      <p>
        <PassageLink passage={passage} />
      </p>
    </div>
  )
}
