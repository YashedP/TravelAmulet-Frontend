import { formatFullDateTime } from '@/lib/format-date'

/** A day, with its year once that is not this one; the full moment when pointed at. */
export function Day({ value }: { value: string }) {
  const date = new Date(value)
  return (
    <time dateTime={value} title={formatFullDateTime(value)}>
      {new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        ...(date.getFullYear() === new Date().getFullYear()
          ? {}
          : { year: 'numeric' }),
      }).format(date)}
    </time>
  )
}
