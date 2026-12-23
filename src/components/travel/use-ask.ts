'use client'

import { useRouter } from 'next/navigation'
import {
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import { questionMaxLength, travelPaths } from '@/lib/travel/routes'

/** The question box: Enter asks, Shift+Enter starts a new line. */
export function useAsk(start = '') {
  const router = useRouter()
  const [question, setQuestion] = useState(start)
  const ask = () => {
    // new lines are for reading while typing; the API takes one line
    const text = question.replace(/\s+/g, ' ').trim()
    if (text) router.push(travelPaths.ask(text))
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
