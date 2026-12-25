import type { ReactNode } from 'react'

/** One plain sentence about how this page stands. It never blocks the page. */
export function Notice({
  title,
  room,
  children,
  action,
  alert = false,
}: {
  title: string
  /** Its longest words, when they can change: the page below stays in its place. */
  room?: string
  children?: ReactNode
  action?: ReactNode
  /** Something went wrong, so it is announced at once. */
  alert?: boolean
}) {
  return (
    <div className="ta-notice">
      {/* without the button, whose words may change */}
      <p
        role={alert ? 'alert' : undefined}
        className={room && 'ta-room'}
        data-room={room}
      >
        <span>
          <b>{title}</b> {children}
        </span>
      </p>
      {action}
    </div>
  )
}
