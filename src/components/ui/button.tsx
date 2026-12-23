'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

const buttonVariants = cva('btn', {
  variants: {
    variant: {
      default: 'btn-main',
      outline: '',
      secondary: '',
      ghost: 'btn-quiet',
      destructive: 'btn-danger',
      'destructive-ghost': 'btn-danger',
      link: 'btn-quiet',
    },
    size: {
      default: '',
      xs: 'btn-sm',
      sm: 'btn-sm',
      lg: '',
      icon: 'btn-icon',
      'icon-xs': 'btn-sm btn-icon',
      'icon-sm': 'btn-sm btn-icon',
      'icon-lg': 'btn-icon',
      inline: 'btn-quiet btn-sm',
      nav: '',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    hold?: string
    status?: 'idle' | 'pending' | 'done' | 'error'
    pendingLabel?: React.ReactNode
    doneLabel?: React.ReactNode
    errorLabel?: React.ReactNode
  }

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  children,
  hold,
  status = 'idle',
  pendingLabel,
  doneLabel = 'Completed',
  errorLabel = 'Try again',
  ref,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  disabled,
  ...props
}: ButtonProps) {
  const element = React.useRef<HTMLButtonElement | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const confirmed = React.useRef(false)
  const stop = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    element.current?.classList.remove('holding')
  }, [])
  React.useEffect(() => stop, [stop])
  React.useEffect(() => {
    if (disabled || status === 'pending') stop()
  }, [disabled, status, stop])
  const start = () => {
    if (!hold || disabled || status === 'pending' || timer.current) return
    element.current?.classList.add('holding')
    timer.current = setTimeout(() => {
      confirmed.current = true
      element.current?.click()
      confirmed.current = false
      stop()
    }, 1100)
  }
  const Comp = asChild ? Slot.Root : 'button'
  const childLabel =
    asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
      ? children.props.children
      : children
  const label =
    status === 'pending'
      ? (pendingLabel ?? childLabel)
      : status === 'done'
        ? doneLabel
        : status === 'error'
          ? errorLabel
          : childLabel
  // Slot must receive the original element so links and Radix actions retain their semantics.
  const content =
    asChild &&
    React.isValidElement<{ children?: React.ReactNode }>(children) ? (
      React.cloneElement(children, {
        children: hold ? <span>{label}</span> : label,
      })
    ) : hold ? (
      <span>{label}</span>
    ) : (
      label
    )
  return (
    <Comp
      {...props}
      ref={(node) => {
        element.current = node as HTMLButtonElement
        if (typeof ref === 'function') return ref(node as HTMLButtonElement)
        if (ref) ref.current = node as HTMLButtonElement
      }}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-status={status}
      className={cn(
        buttonVariants({ variant, size }),
        hold && 'hold',
        className,
      )}
      disabled={disabled || status === 'pending'}
      aria-busy={status === 'pending' || undefined}
      onClick={(event) => {
        if (hold && !confirmed.current) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        onClick?.(event)
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        if (!event.defaultPrevented && event.button === 0) start()
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event)
        stop()
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event)
        stop()
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event)
        stop()
      }}
      onBlur={(event) => {
        onBlur?.(event)
        stop()
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (hold && ['Enter', ' '].includes(event.key)) {
          event.preventDefault()
          if (!event.repeat) start()
        }
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event)
        if (hold && ['Enter', ' '].includes(event.key)) {
          event.preventDefault()
          stop()
        }
      }}
    >
      {content}
    </Comp>
  )
}
export { Button, buttonVariants }
export type { ButtonProps }
