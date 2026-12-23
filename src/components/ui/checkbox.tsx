'use client'
import * as React from 'react'
import { cn } from '@/lib/utils'
type CheckboxProps = Omit<
  React.ComponentProps<'input'>,
  'type' | 'checked' | 'defaultChecked'
> & {
  checked?: boolean | 'indeterminate'
  defaultChecked?: boolean | 'indeterminate'
  onCheckedChange?: (checked: boolean) => void
}
export function Checkbox({
  className,
  checked,
  defaultChecked,
  onCheckedChange,
  onChange,
  ref,
  ...props
}: CheckboxProps) {
  const element = React.useRef<HTMLInputElement | null>(null)
  React.useLayoutEffect(() => {
    if (element.current)
      element.current.indeterminate =
        checked === 'indeterminate' ||
        (checked === undefined && defaultChecked === 'indeterminate')
  }, [checked, defaultChecked])
  return (
    <span className={cn('check', className)}>
      <input
        {...props}
        data-slot="checkbox"
        type="checkbox"
        ref={(node) => {
          element.current = node
          if (typeof ref === 'function') return ref(node)
          if (ref) ref.current = node
        }}
        checked={checked === undefined ? undefined : checked === true}
        defaultChecked={
          defaultChecked === undefined ? undefined : defaultChecked === true
        }
        onChange={(event) => {
          onChange?.(event)
          onCheckedChange?.(event.target.checked)
        }}
      />
    </span>
  )
}
