'use client'

import { useAsk } from '@/components/directions/use-ask'

export function V1Ask({ placeholder }: { placeholder: string }) {
  const { form, field } = useAsk('1')
  return (
    <form className="v1-ask" {...form}>
      <textarea
        aria-label="Where do you want to go?"
        placeholder={placeholder}
        rows={2}
        {...field}
      />
      <button className="v1-button" type="submit">
        Ask
      </button>
    </form>
  )
}
