import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
export function Steps({
  pos,
  total,
  lg,
  done,
  className,
  ...props
}: ComponentProps<'span'> & {
  pos: number
  total: number
  lg?: boolean
  done?: boolean
}) {
  return (
    <span
      className={cn('steps', lg && 'lg', className)}
      role="img"
      aria-label={`Step ${pos} of ${total}`}
      {...props}
    >
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          className={
            i + 1 < pos || done ? 'past' : i + 1 === pos ? 'now' : undefined
          }
        />
      ))}
    </span>
  )
}
