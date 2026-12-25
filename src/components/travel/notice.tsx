import type { ReactNode } from 'react'

/** One plain sentence about how this page stands. It never blocks the page. */
export function Notice({
  title,
  children,
  action,
  alert = false,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  /** Something went wrong, so it is announced at once. */
  alert?: boolean
}) {
  return (
    <div className="ta-notice">
      {/* without the button, whose words may change */}
      <p role={alert ? 'alert' : undefined}>
        <b>{title}</b> {children}
      </p>
      {action}
    </div>
  )
}
