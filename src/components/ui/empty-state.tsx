import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
export function EmptyState({
  icon,
  title,
  description,
  children,
  className,
  ...props
}: Omit<ComponentProps<'div'>, 'title'> & {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
}) {
  return (
    <div className={cn('empty', className)} {...props}>
      {icon}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {children}
    </div>
  )
}
