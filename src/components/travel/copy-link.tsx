'use client'

import { useEffect, useRef, useState } from 'react'

import type { ApiAnswer } from '@/lib/api/travel-types'
import { formatKeptUntil } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

/** How long the button says that it worked. */
const saidFor = 4000

export type Copied = 'idle' | 'copied' | 'refused'

/** Copies the answer's own address, which holds the question as well. */
export function useCopyLink(
  answer: ApiAnswer | undefined,
  say: (note: string) => void,
) {
  const [state, setState] = useState<Copied>('idle')
  // the line stays when the button is itself again
  const [until, setUntil] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  // the line is wanted for something else
  const forget = () => setUntil(null)
  if (!answer) return { state, until, forget, address: '', copy: undefined }
  const address = () =>
    window.location.origin + travelPaths.answer(answer.id, answer.question)
  const copy = async () => {
    const line = formatKeptUntil(answer.expires_at)
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(address())
      setState('copied')
      timer.current = setTimeout(() => setState('idle'), saidFor)
      say(`Link copied. ${line}`)
    } catch {
      // the browser said no, so the visitor copies it by hand
      setState('refused')
    }
    setUntil(line)
  }
  return {
    state,
    until,
    forget,
    address: state === 'refused' ? address() : '',
    copy: () => void copy(),
  }
}

/** Both texts have their place, so nothing beside the button moves. */
export function CopyButton({
  state,
  copy,
}: {
  state: Copied
  /** Missing until the answer is whole: only then it has an address. */
  copy: (() => void) | undefined
}) {
  const copied = state === 'copied'
  return (
    <button
      type="button"
      className="ta-back ta-copy"
      disabled={!copy}
      onClick={copy}
    >
      <span data-idle={copied || undefined}>Copy link</span>
      <span data-idle={!copied || undefined}>Link copied</span>
    </button>
  )
}

/** The address to copy by hand, already selected. */
export function LinkField({ address }: { address: string }) {
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    field.current?.focus({ preventScroll: true })
    field.current?.select()
  }, [])
  return (
    <input
      ref={field}
      className="ta-address"
      aria-label="Link to this answer"
      readOnly
      value={address}
      onFocus={(event) => event.currentTarget.select()}
    />
  )
}
