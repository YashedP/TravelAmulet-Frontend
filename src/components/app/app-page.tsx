import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
export type AppPageWidth = 'data' | 'workspace' | 'focused'
export function appPageClassName(width: AppPageWidth, className?: string) {
  return cn('page stack', width === 'focused' && 'narrow', className)
}
export function AppPage({
  width,
  className,
  ...props
}: ComponentProps<'section'> & { width: AppPageWidth }) {
  return (
    <section
      data-app-page-width={width}
      className={appPageClassName(width, className)}
      {...props}
    />
  )
}
export function AppPageHeader({
  title,
  description,
  actions,
  className,
  ...props
}: Omit<ComponentProps<'header'>, 'children'> & {
  title: string
  description: ReactNode
  actions?: ReactNode
}) {
  // A line of words is a paragraph, as in the mocks; anything else (a loading
  // bar, a composed line) is a div, which a paragraph may not hold.
  const Line =
    typeof description === 'string' || typeof description === 'number'
      ? 'p'
      : 'div'
  return (
    <header data-app-page-header className={cn('head', className)} {...props}>
      <div>
        <h1>{title}</h1>
        {description && <Line className="small">{description}</Line>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  )
}
export function AppToolbar({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('toolbar', className)} {...props} />
}
