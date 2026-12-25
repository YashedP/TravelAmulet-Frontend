'use client'

import { useRouter } from 'next/navigation'
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import { questionMaxLength, travelPaths } from '@/lib/travel/routes'

let asked: string | undefined

/** Says that a visitor asked this just now, and did not reload or go back. */
export function noteAsked(question: string) {
  asked = question
}

/** Whether this question was just asked. Only the first caller is told so. */
export function takeAsked(question: string | undefined) {
  if (question === undefined || question !== asked) return false
  asked = undefined
  return true
}

/** The question box: Enter asks, Shift+Enter starts a new line. */
export function useAsk({
  value,
  onChange,
  same,
  onSame,
}: {
  value: string
  onChange: (question: string) => void
  /** The question this page is about. */
  same?: string
  /** Instead of asking the same words once more. */
  onSame?: () => void
}) {
  const router = useRouter()
  const box = useRef<HTMLTextAreaElement>(null)
  const [empty, setEmpty] = useState(false)
  const ask = () => {
    // new lines are for reading while typing; the API takes one line
    const text = value.replace(/\s+/g, ' ').trim()
    if (!text) {
      setEmpty(true)
      box.current?.focus()
      return
    }
    if (onSame && text === same) return onSame()
    noteAsked(text)
    router.push(travelPaths.ask(text))
  }
  return {
    // also when somebody else filled the box
    empty: empty && !value.trim(),
    form: {
      onSubmit: (event: FormEvent) => {
        event.preventDefault()
        ask()
      },
    },
    field: {
      ref: box,
      value,
      onChange: (event: ChangeEvent<HTMLTextAreaElement>) => {
        setEmpty(false)
        onChange(event.target.value)
      },
      onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (
          event.key === 'Enter' &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault()
          ask()
        }
      },
      maxLength: questionMaxLength,
    },
  }
}
