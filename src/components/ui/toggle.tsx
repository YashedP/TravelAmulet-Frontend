'use client'
import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Toggle as TogglePrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'
const toggleVariants = cva('tab system-toggle', {
  variants: {
    variant: { default: '', outline: '' },
    size: { default: '', sm: 'btn-sm', lg: '' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})
function Toggle({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size }), className)}
      {...props}
    />
  )
}
export { Toggle, toggleVariants }
