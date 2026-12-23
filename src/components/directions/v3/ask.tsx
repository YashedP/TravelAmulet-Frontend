'use client'

import { useAsk } from '@/components/directions/use-ask'

export function V3Ask({ placeholder }: { placeholder: string }) {
  const { form, field } = useAsk('3')
  return (
    <form className="v3-ask" {...form}>
      <textarea
        aria-label="Where do you want to go?"
        placeholder={placeholder}
        rows={2}
        {...field}
      />
      <button className="v3-button" type="submit">
        Ask
      </button>
    </form>
  )
}
