'use client'
import * as React from 'react'
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DialogFriction,
  DialogHoldHint,
  DialogTypedField,
  useDialogFriction,
  type DialogFrictionProps,
} from '@/components/ui/dialog-friction'
import {
  OverlayProvider,
  useOverlayLayer,
  useOverlayRoot,
} from '@/components/ui/overlay-layer'
function AlertDialog({
  open: openProp,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Root>) {
  const { state, open, setOpen } = useOverlayRoot({
    open: openProp,
    defaultOpen,
    onOpenChange,
  })
  return (
    <OverlayProvider state={state}>
      <AlertDialogPrimitive.Root
        data-slot="alert-dialog"
        open={open}
        onOpenChange={setOpen}
        {...props}
      />
    </OverlayProvider>
  )
}
function AlertDialogTrigger(
  props: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>,
) {
  return (
    <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
  )
}
function AlertDialogPortal(
  props: React.ComponentProps<typeof AlertDialogPrimitive.Portal>,
) {
  return (
    <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
  )
}
function AlertDialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
  return (
    <AlertDialogPrimitive.Overlay
      data-slot="alert-dialog-overlay"
      className={cn('overlay', className)}
      {...props}
    />
  )
}
function AlertDialogContent({
  className,
  size = 'default',
  typed,
  hold,
  children,
  ref,
  onEscapeKeyDown,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> &
  DialogFrictionProps & { size?: 'default' | 'sm' }) {
  const layer = useOverlayLayer({ ref, onEscapeKeyDown })
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <div className="system-dialog-position">
        <AlertDialogPrimitive.Content
          data-slot="alert-dialog-content"
          data-size={size}
          className={cn('dialog', className)}
          {...props}
          {...layer}
        >
          <DialogFriction typed={typed} hold={hold}>
            {children}
          </DialogFriction>
        </AlertDialogPrimitive.Content>
      </div>
    </AlertDialogPortal>
  )
}
function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('system-dialog-header', className)}
      {...props}
    />
  )
}
function AlertDialogFooter({
  className,
  children,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <>
      <DialogTypedField />
      <div
        data-slot="alert-dialog-footer"
        className={cn('actions', className)}
        {...props}
      >
        <DialogHoldHint />
        {children}
      </div>
    </>
  )
}
function AlertDialogMedia({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div data-slot="alert-dialog-media" className={className} {...props} />
}
function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={className}
      {...props}
    />
  )
}
function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={className}
      {...props}
    />
  )
}
function AlertDialogAction({
  className,
  variant = 'default',
  size = 'default',
  hold,
  disabled,
  asChild,
  children,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action> &
  Pick<React.ComponentProps<typeof Button>, 'variant' | 'size' | 'hold'>) {
  const friction = useDialogFriction()
  return (
    <AlertDialogPrimitive.Action asChild {...props}>
      <Button
        data-slot="alert-dialog-action"
        variant={variant}
        size={size}
        className={className}
        disabled={
          disabled || (!!friction.typed && friction.value !== friction.typed)
        }
        hold={hold || friction.hold || undefined}
        asChild={asChild}
      >
        {children}
      </Button>
    </AlertDialogPrimitive.Action>
  )
}
function AlertDialogCancel({
  className,
  variant = 'outline',
  size = 'default',
  asChild,
  children,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel> &
  Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
  return (
    <AlertDialogPrimitive.Cancel asChild {...props}>
      <Button
        data-slot="alert-dialog-cancel"
        variant={variant}
        size={size}
        asChild={asChild}
        className={className}
      >
        {children}
      </Button>
    </AlertDialogPrimitive.Cancel>
  )
}
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
}
