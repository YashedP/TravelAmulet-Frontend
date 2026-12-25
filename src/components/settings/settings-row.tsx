import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function SettingsRow({
  id,
  title,
  description,
  status,
  wide = false,
  actions,
  children,
}: {
  id?: string
  title: string
  description: ReactNode
  status?: ReactNode
  wide?: boolean
  actions?: ReactNode
  children: ReactNode
}) {
  const what = (
    <div className="what">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {status}
    </div>
  )
  return (
    <section id={id} className={cn('srow', wide && 'wide')}>
      {actions ? (
        <div className="wide-head">
          {what}
          {actions}
        </div>
      ) : (
        what
      )}
      {children}
    </section>
  )
}
