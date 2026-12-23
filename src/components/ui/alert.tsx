import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const alertVariants = cva('alert', {
  variants: {
    variant: { default: '', destructive: '', warning: '', success: '' },
  },
  defaultVariants: { variant: 'default' },
})

function Alert({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  const items = React.Children.toArray(children)
  const isText = (item: React.ReactNode) =>
    React.isValidElement(item) &&
    (item.type === AlertTitle || item.type === AlertDescription)
  const text = items.filter(isText)
  const firstTextIndex = items.findIndex(isText)
  const content = items.map((item, index) => {
    if (!isText(item)) return item
    if (index !== firstTextIndex) return null
    return (
      <div key="content" className="system-alert-content">
        {text}
      </div>
    )
  })
  return (
    <div
      data-slot="alert"
      role="alert"
      data-c={
        variant === 'destructive'
          ? 'bad'
          : variant === 'warning'
            ? 'warn'
            : variant === 'success'
              ? 'ok'
              : undefined
      }
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      {content}
    </div>
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn('system-alert-title', className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn('system-alert-description', className)}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-action"
      className={cn('system-alert-action', className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
