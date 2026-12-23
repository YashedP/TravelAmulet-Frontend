'use client'

import { useAsk } from './use-ask'

export function Ask({ placeholder }: { placeholder: string }) {
  const { form, field } = useAsk()
  return (
    <form className="ta-ask" {...form}>
      <textarea
        aria-label="Where do you want to go?"
        placeholder={placeholder}
        rows={2}
        {...field}
      />
      <button className="ta-button" type="submit">
        Ask
      </button>
    </form>
  )
}
