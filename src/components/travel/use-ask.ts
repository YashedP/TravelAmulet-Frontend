'use client'

import { useRouter } from 'next/navigation'
import {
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
export function useAsk(start = '') {
  const router = useRouter()
  const [question, setQuestion] = useState(start)
  const ask = () => {
    // new lines are for reading while typing; the API takes one line
    const text = question.replace(/\s+/g, ' ').trim()
    if (!text) return
    noteAsked(text)
    router.push(travelPaths.ask(text))
  }
  return {
    form: {
      onSubmit: (event: FormEvent) => {
        event.preventDefault()
        ask()
      },
    },
    field: {
      value: question,
      onChange: (event: ChangeEvent<HTMLTextAreaElement>) =>
        setQuestion(event.target.value),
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
