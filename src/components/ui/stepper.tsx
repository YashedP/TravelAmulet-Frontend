'use client'
import * as React from 'react'
import { cn } from '@/lib/utils'
export function Stepper({
  className,
  onValueChange,
  onChange,
  ref,
  ...props
}: Omit<React.ComponentProps<'input'>, 'type'> & {
  onValueChange?: (value: number) => void
}) {
  const input = React.useRef<HTMLInputElement | null>(null)
  const step = (direction: number) => {
    const el = input.current
    if (!el || el.disabled || el.readOnly) return
    const previous = el.value
    if (direction > 0) el.stepUp()
    else el.stepDown()
    const value = el.value
    if (value === previous) return
    el.value = previous
    // Use the native setter so React's form onChange observes the same event as typing.
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }
  // Each button says which number it steps, so a form with several steppers reads clearly.
  const field = props['aria-label']
  return (
    <span className={cn('stepper', props.disabled && 'is-disabled', className)}>
      <button
        type="button"
        aria-label={field ? `Fewer ${field}` : 'Fewer'}
        disabled={props.disabled || props.readOnly}
        onClick={() => step(-1)}
      >
        −
      </button>
      <input
        {...props}
        type="number"
        ref={(node) => {
          input.current = node
          if (typeof ref === 'function') return ref(node)
          if (ref) ref.current = node
        }}
        onChange={(event) => {
          onChange?.(event)
          onValueChange?.(event.currentTarget.valueAsNumber)
        }}
      />
      <button
        type="button"
        aria-label={field ? `More ${field}` : 'More'}
        disabled={props.disabled || props.readOnly}
        onClick={() => step(1)}
      >
        +
      </button>
    </span>
  )
}
