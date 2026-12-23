'use client'

import { useRouter } from 'next/navigation'
import {
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import { askPath, type Version } from '@/lib/travel/routes'

/** The question box: Enter asks, Shift+Enter starts a new line. */
export function useAsk(version: Version, initial = '') {
  const router = useRouter()
  const [question, setQuestion] = useState(initial)
  const ask = () => {
    if (question.trim()) router.push(askPath(version, question))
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
