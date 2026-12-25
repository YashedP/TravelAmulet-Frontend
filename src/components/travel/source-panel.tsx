'use client'

import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'

import type { ApiCite, ApiPassage } from '@/lib/api/travel-types'
import { useNarrow } from '@/lib/use-narrow'
import { sectionLabel } from '@/lib/travel/format'
import { drawTime } from '@/lib/travel/passage'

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

/**
 * The sheet hides the page behind it from a screen reader until it has left,
 * and the focus is back in the page before that. So the page is given back
 * together with the focus, and hidden again when the leaving sheet comes back.
 * The marked elements are the ones that the dialog itself hides.
 */
function hidePage(hidden: boolean) {
  for (const part of document.querySelectorAll('[data-aria-hidden="true"]'))
    if (hidden) part.setAttribute('aria-hidden', 'true')
    else part.removeAttribute('aria-hidden')
}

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
  // the words stay while the panel leaves
  const [shown, setShown] = useState(source)
  if (source && source !== shown) setShown(source)
  useLayoutEffect(() => {
    if (source) from.current = source.from
  }, [source])
  // The focus goes back at once, and not when the panel has left. This runs
  // after the sheet has let go of the focus.
  const open = source !== null
  useEffect(() => {
    if (!open) return
    hidePage(true)
    return () => {
      hidePage(false)
      from.current?.focus({ preventScroll: true })
    }
  }, [open])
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
      open={open}
      onOpenChange={(next) => !next && onClose()}
      modal={narrow}
    >
      <Dialog.Portal>
        {narrow && <Dialog.Overlay className="ta-veil" />}
        <Dialog.Content
          className="ta-source"
          data-beside={shown?.inYear || undefined}
          aria-describedby={undefined}
          // a pointer beside the answer stays in the answer
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (narrow || source?.keyboard)
              (event.currentTarget as HTMLElement)
                .querySelector<HTMLElement>('.ta-close')
                ?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => !narrow && event.preventDefault()}
        >
          <div onKeyDown={leave}>
            {shown && <Source key={shown.key} source={shown} />}
            <Dialog.Close className="ta-close" aria-label="Close source">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Source({ source }: { source: OpenSource }) {
  const { claim, cite, passage, keyboard } = source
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
    // pressed by keyboard while the panel is open, or still leaving
    if (keyboard && !panel.contains(document.activeElement))
      panel.querySelector<HTMLElement>('.ta-close')?.focus()
  }, [source, keyboard])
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
