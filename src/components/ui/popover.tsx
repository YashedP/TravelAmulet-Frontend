'use client'

import * as React from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'
import { useFloatOrigin } from '@/components/ui/float-origin'

function Popover({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
  className,
  ref,
  align = 'center',
  sideOffset = 6,
  collisionPadding = 8,
  density = 'default',
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content> & {
  density?: 'default' | 'compact'
}) {
  const setElement = useFloatOrigin()
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        ref={(node) => {
          const cleanup = setElement(node)
          const forwardedCleanup =
            typeof ref === 'function' ? ref(node) : undefined
          if (ref && typeof ref !== 'function') ref.current = node
          return () => {
            cleanup?.()
            if (typeof forwardedCleanup === 'function') forwardedCleanup()
            else if (typeof ref === 'function') ref(null)
            else if (ref) ref.current = null
          }
        }}
        data-slot="popover-content"
        data-density={density}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn('float menu', className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="popover-header"
      className={cn('field', className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <div
      data-slot="popover-title"
      className={cn('label', className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="popover-description"
      className={cn('help', className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
