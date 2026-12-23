import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from './sheet'

afterEach(cleanup)

/** A drawer that asks before closing, as the list pages' edit drawers do. */
function DrawerWithConfirmation() {
  const [open, setOpen] = useState(true)
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) setConfirm(true)
        }}
      >
        <SheetContent
          onEscapeKeyDown={(event) => {
            if (confirm) event.preventDefault()
          }}
        >
          <SheetHeader>
            <SheetTitle>Edit</SheetTitle>
            <SheetDescription>A drawer with changes</SheetDescription>
          </SheetHeader>
          <input aria-label="Name" />
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard?</AlertDialogTitle>
            <AlertDialogDescription>Unsaved changes</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <button type="button" onClick={() => setOpen(false)}>
              Discard
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

const escape = (target: Element) =>
  fireEvent.keyDown(target, { key: 'Escape', bubbles: true, cancelable: true })

describe('overlay layers', () => {
  test('an Escape pressed as the confirmation takes focus closes the confirmation, not nothing', async () => {
    render(<DrawerWithConfirmation />)
    const drawer = await screen.findByRole('dialog', { name: 'Edit' })
    // Press Escape again the moment focus lands in the confirmation: Radix has
    // not yet moved its document listener from the drawer to the dialog.
    let pressedEarly = false
    const early = (event: FocusEvent) => {
      const target = event.target as HTMLElement
      if (pressedEarly || !target.closest('[role="alertdialog"]')) return
      pressedEarly = true
      escape(target)
    }
    document.addEventListener('focusin', early)
    await act(async () => {
      escape(screen.getByRole('textbox', { name: 'Name' }))
    })
    document.removeEventListener('focusin', early)
    expect(pressedEarly).toBe(true)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(drawer.isConnected).toBe(true)
  })

  test('the drawer hears Escape again once the confirmation has closed', async () => {
    render(<DrawerWithConfirmation />)
    await screen.findByRole('dialog', { name: 'Edit' })
    const name = screen.getByRole('textbox', { name: 'Name' })
    await act(async () => {
      escape(name)
    })
    const alert = await screen.findByRole('alertdialog', { name: 'Discard?' })
    await act(async () => {
      escape(alert)
    })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await act(async () => {
      escape(name)
    })
    expect(
      await screen.findByRole('alertdialog', { name: 'Discard?' }),
    ).toBeTruthy()
  })
})
