import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
export function RadioChoice({
  className,
  label,
  description,
  children,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'children'> & {
  label?: ReactNode
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <label className={cn('choice', className)}>
      <input type="radio" {...props} />
      <div>
        {label && <b>{label}</b>}
        {description && <span>{description}</span>}
        {children}
      </div>
    </label>
  )
}
