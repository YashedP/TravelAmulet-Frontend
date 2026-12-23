'use client'

import { useId } from 'react'

import { useAsk } from './use-ask'

export function Ask({
  placeholder,
  start,
  error,
}: {
  placeholder: string
  /** A question to change, instead of an empty box. */
  start?: string
  error?: string
}) {
  const { form, field } = useAsk(start)
  const errorId = useId()
  return (
    <form className="ta-ask" {...form}>
      <textarea
        aria-label="Where do you want to go?"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        placeholder={placeholder}
        rows={2}
        {...field}
      />
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
      <button className="ta-button" type="submit">
        Ask
      </button>
    </form>
  )
}
