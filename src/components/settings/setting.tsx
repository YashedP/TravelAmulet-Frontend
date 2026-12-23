import type { ReactNode } from 'react'

/** A block of settings that belong together, under its name unless the section says it. */
export function SettingBlock({
  id,
  title,
  children,
}: {
  id?: string
  title?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="sblock" aria-label={title}>
      {title && (
        <div className="sblock-head">
          <h3>{title}</h3>
        </div>
      )}
      <div className="sitems">{children}</div>
    </section>
  )
}

/** One setting: its name over its value on the left, its control on the right. */
export function Setting({
  id,
  title,
  description,
  children,
}: {
  id?: string
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="sitem" id={id}>
      <div className="sitem-what">
        <b>{title}</b>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="sitem-control">{children}</div>}
    </div>
  )
}
