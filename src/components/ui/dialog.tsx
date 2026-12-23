'use client'
import * as React from 'react'
import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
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
function Dialog({
  open: openProp,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const { state, open, setOpen } = useOverlayRoot({
    open: openProp,
    defaultOpen,
    onOpenChange,
  })
  return (
    <OverlayProvider state={state}>
      <DialogPrimitive.Root
        data-slot="dialog"
        open={open}
        onOpenChange={setOpen}
        {...props}
      />
    </OverlayProvider>
  )
}
function DialogTrigger(
  props: React.ComponentProps<typeof DialogPrimitive.Trigger>,
) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}
function DialogPortal(
  props: React.ComponentProps<typeof DialogPrimitive.Portal>,
) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}
function DialogClose(
  props: React.ComponentProps<typeof DialogPrimitive.Close>,
) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}
function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn('overlay', className)}
      {...props}
    />
  )
}
function DialogContent({
  className,
  children,
  // Sys.dialog has no close button; a dialog that needs one (Confirm it is
  // you) asks for it and gets the mock's quiet small icon button in its head.
  showCloseButton = false,
  typed,
  hold,
  ref,
  onEscapeKeyDown,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> &
  DialogFrictionProps & { showCloseButton?: boolean }) {
  const layer = useOverlayLayer({ ref, onEscapeKeyDown })
  return (
    <DialogPortal>
      <DialogOverlay />
      <div className="system-dialog-position">
        <DialogPrimitive.Content
          data-slot="dialog-content"
          className={cn('dialog', className)}
          {...props}
          {...layer}
        >
          <DialogFriction typed={typed} hold={hold}>
            {children}
            {showCloseButton && (
              <DialogPrimitive.Close asChild>
                <Button
                  variant="ghost"
                  className="system-float-close"
                  size="icon-sm"
                  aria-label="Close"
                >
                  <X />
                </Button>
              </DialogPrimitive.Close>
            )}
          </DialogFriction>
        </DialogPrimitive.Content>
      </div>
    </DialogPortal>
  )
}
function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('system-dialog-header', className)}
      {...props}
    />
  )
}
function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & { showCloseButton?: boolean }) {
  return (
    <>
      <DialogTypedField />
      <div
        data-slot="dialog-footer"
        className={cn('actions', className)}
        {...props}
      >
        <DialogHoldHint />
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close asChild>
            <Button variant="outline">Close</Button>
          </DialogPrimitive.Close>
        )}
      </div>
    </>
  )
}
/** A confirm action that consumes optional typed/hold friction on DialogContent. */
function DialogConfirm({
  disabled,
  hold,
  ...props
}: React.ComponentProps<typeof Button>) {
  const friction = useDialogFriction()
  return (
    <Button
      disabled={
        disabled || (!!friction.typed && friction.value !== friction.typed)
      }
      hold={hold || friction.hold || undefined}
      {...props}
    />
  )
}
function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={className}
      {...props}
    />
  )
}
function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={className}
      {...props}
    />
  )
}
export {
  Dialog,
  DialogClose,
  DialogConfirm,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
