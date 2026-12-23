'use client'

import { useRouter } from 'next/navigation'
import {
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import { askPath } from '@/lib/travel/routes'

/** The question box: Enter asks, Shift+Enter starts a new line. */
export function useAsk() {
  const router = useRouter()
  const [question, setQuestion] = useState('')
  const ask = () => {
    if (question.trim()) router.push(askPath(question))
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
      maxLength: 400,
    },
  }
}
