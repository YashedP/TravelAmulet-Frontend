import type { ReactNode } from 'react'

/**
 * A dialog, menu or popover is portalled out of the page, so the page's root
 * class (`pg-settings`) is set again inside it. It is `display: contents`, so
 * the float keeps its own grid and spacing.
 */
export function SettingsFloat({ children }: { children: ReactNode }) {
  return <div className="pg-settings settings-float">{children}</div>
}
