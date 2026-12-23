'use client'

import { useAsk } from '@/components/directions/use-ask'

export function V2Ask({ placeholder }: { placeholder: string }) {
  const { form, field } = useAsk('2')
  return (
    <form className="v2-ask" {...form}>
      <textarea
        aria-label="Where do you want to go?"
        placeholder={placeholder}
        rows={2}
        {...field}
      />
      <button className="v2-button" type="submit">
        Ask
      </button>
    </form>
  )
}
