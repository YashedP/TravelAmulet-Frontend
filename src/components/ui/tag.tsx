import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const URGENCY = {
  routine: 'Routine',
  important: 'Important',
  emergency: 'Emergency',
} as const
export type Urgency = keyof typeof URGENCY
type UrgencyProps = ComponentProps<'span'> & { urgency: Urgency }
export function UrgencyTag({ urgency, className, ...props }: UrgencyProps) {
  if (!urgency || urgency === 'routine') return null
  return (
    <span className={cn('tag', className)} data-u={urgency} {...props}>
      {URGENCY[urgency]}
    </span>
  )
}
export function UrgencyValue({ urgency, className, ...props }: UrgencyProps) {
  return (
    <span className={cn('tag solo', className)} data-u={urgency} {...props}>
      {URGENCY[urgency] || urgency}
    </span>
  )
}

/** A plain grey tag for a label with no meaning of its own. */
export function Tag({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span className={cn('tag solo', className)} data-u="routine" {...props} />
  )
}
