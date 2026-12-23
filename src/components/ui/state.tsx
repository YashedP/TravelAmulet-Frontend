import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const RING = (
  <circle
    cx="7"
    cy="7"
    r="5.75"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
  />
)
const DISC = <circle cx="7" cy="7" r="6.4" fill="currentColor" />
const line = (d: string, w = 1.25) => (
  <path
    d={d}
    fill="none"
    stroke="currentColor"
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)
const cut = (d: string) => (
  <path
    d={d}
    fill="none"
    stroke="var(--on-accent)"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)
const MARK = {
  ring: RING,
  dashed: (
    <circle
      cx="7"
      cy="7"
      r="5.75"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeDasharray="2.3 2.216"
      strokeDashoffset="1.15"
    />
  ),
  live: (
    <>
      {RING}
      <circle cx="7" cy="7" r="3.3" fill="currentColor" />
    </>
  ),
  done: (
    <>
      {DISC}
      {cut('M4.35 7.25l1.8 1.8 3.5-3.9')}
    </>
  ),
  slash: (
    <>
      {RING}
      {line('M4.55 9.45l4.9-4.9')}
    </>
  ),
  alert: (
    <>
      {DISC}
      {cut('M7 3.9v3.5')}
      <circle cx="7" cy="9.9" r="0.85" fill="var(--on-accent)" />
    </>
  ),
  fail: (
    <>
      {DISC}
      {cut('M5 5l4 4M9 5l-4 4')}
    </>
  ),
  dot: (
    <>
      {RING}
      <circle cx="7" cy="7" r="2" fill="currentColor" />
    </>
  ),
  pause: (
    <>
      {RING}
      {line('M5.7 5v4M8.3 5v4', 1.4)}
    </>
  ),
  stop: (
    <>
      {DISC}
      <rect
        x="4.75"
        y="4.75"
        width="4.5"
        height="4.5"
        rx="1"
        fill="var(--on-accent)"
      />
    </>
  ),
  circle: RING,
}
export const STATE = {
  queued: ['dashed', 'Queued'],
  active: ['live', 'Active', 'text'],
  completed: ['done', 'Completed', 'ok'],
  canceled: ['slash', 'Canceled'],
  missed: ['alert', 'Missed', 'warn'],
  delivery_failed: ['fail', 'Delivery failed', 'bad'],
} as const
export const STATUS = {
  active: ['dot', 'Active', 'ok'],
  paused: ['pause', 'Paused'],
  ended: ['stop', 'Ended'],
  expired: ['stop', 'Expired'],
  revoked: ['slash', 'Revoked'],
} as const

export type StateKind = keyof typeof STATE | keyof typeof STATUS
export type StateMark = keyof typeof MARK
export function State({
  kind,
  standing,
  label,
  icon,
  className,
  ...props
}: Omit<ComponentProps<'span'>, 'children'> & {
  kind: StateKind | (string & {})
  // Select the thing's standing status rather than a run state.
  standing?: boolean
  label?: string
  icon?: StateMark
}) {
  const table: Record<string, readonly [StateMark, string, string?]> = standing
    ? STATUS
    : STATE
  const statuses: Record<string, readonly [StateMark, string, string?]> = STATUS
  const [drawing, word, color] = table[kind] || statuses[kind] || ['ring', kind]
  return (
    <span className={cn('state', className)} data-c={color} {...props}>
      <svg className="lucide mark" viewBox="0 0 14 14" aria-hidden="true">
        {MARK[icon || drawing]}
      </svg>
      {label || word}
    </span>
  )
}
