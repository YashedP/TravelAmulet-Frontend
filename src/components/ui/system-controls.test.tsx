import { expect, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { Button } from './button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogTitle,
} from './alert-dialog'
import { Checkbox } from './checkbox'
import { Stepper } from './stepper'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'

test('a held confirm rejects a click and early release, then confirms once after a full hold', async () => {
  let calls = 0
  render(
    <Button
      hold="delete"
      onClick={() => {
        calls++
      }}
    >
      Delete
    </Button>,
  )
  const button = screen.getByRole('button', { name: 'Delete' })
  fireEvent.click(button)
  expect(calls).toBe(0)
  fireEvent.pointerDown(button, { button: 0 })
  fireEvent.pointerUp(button)
  expect(button.classList.contains('holding')).toBe(false)
  await new Promise((resolve) => setTimeout(resolve, 1150))
  expect(calls).toBe(0)
  fireEvent.keyDown(button, { key: ' ' })
  expect(button.classList.contains('holding')).toBe(true)
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1150))
  })
  expect(calls).toBe(1)
  fireEvent.keyUp(button, { key: ' ' })
  expect(calls).toBe(1)
})

test('typed and held Radix actions cannot invoke the action or dismiss before both frictions pass', async () => {
  let calls = 0
  render(
    <AlertDialog defaultOpen>
      <AlertDialogContent
        typed="DELETE"
        hold="delete"
        aria-describedby={undefined}
      >
        <AlertDialogTitle>Delete Account</AlertDialogTitle>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              calls++
            }}
          >
            Confirm
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>,
  )
  const button = screen.getByRole('button', {
    name: 'Confirm',
  }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  fireEvent.change(screen.getByPlaceholderText('DELETE'), {
    target: { value: 'delete' },
  })
  expect(button.disabled).toBe(true)
  fireEvent.change(screen.getByPlaceholderText('DELETE'), {
    target: { value: 'DELETE' },
  })
  expect(button.disabled).toBe(false)
  fireEvent.click(button)
  expect(calls).toBe(0)
  expect(screen.getByRole('alertdialog')).toBeTruthy()
  fireEvent.keyDown(button, { key: 'Enter' })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1150))
  })
  expect(calls).toBe(1)
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

test('checkbox exposes indeterminate state through a real form control', () => {
  const { rerender } = render(
    <Checkbox
      aria-label="Select rows"
      checked="indeterminate"
      onCheckedChange={() => {}}
    />,
  )
  const checkbox = screen.getByRole('checkbox') as HTMLInputElement
  expect(checkbox.indeterminate).toBe(true)
  rerender(
    <Checkbox aria-label="Select rows" checked onCheckedChange={() => {}} />,
  )
  expect(checkbox.indeterminate).toBe(false)
  expect(checkbox.checked).toBe(true)
})

test('stepper buttons preserve native changes, bounds, and controlled values', () => {
  const changes: number[] = []
  function Form() {
    const [value, setValue] = useState(2)
    return (
      <Stepper
        aria-label="Count"
        name="count"
        min={1}
        max={3}
        value={value}
        onChange={(event) => {
          changes.push(event.currentTarget.valueAsNumber)
          setValue(event.currentTarget.valueAsNumber)
        }}
      />
    )
  }
  render(<Form />)
  fireEvent.click(screen.getByRole('button', { name: 'More Count' }))
  expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('3')
  expect(changes).toEqual([3])
  fireEvent.click(screen.getByRole('button', { name: 'More Count' }))
  expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('3')
  fireEvent.click(screen.getByRole('button', { name: 'Fewer Count' }))
  expect(changes.at(-1)).toBe(2)
})

test('single-choice Radix toggles have one sliding highlight and update it with selection', async () => {
  render(
    <ToggleGroup type="single" defaultValue="one">
      <ToggleGroupItem value="one">7 days</ToggleGroupItem>
      <ToggleGroupItem value="two">30 days</ToggleGroupItem>
    </ToggleGroup>,
  )
  const seg = document.querySelector('[data-slot="toggle-group"]')!
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(seg.classList.contains('slide')).toBe(true)
  const buttons = seg.querySelectorAll('button')
  Object.defineProperty(buttons[1], 'offsetLeft', { value: 80 })
  fireEvent.click(buttons[1])
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect((seg as HTMLElement).style.getPropertyValue('--tx')).toBe('80px')
  expect(seg.querySelectorAll('[data-state="on"]')).toHaveLength(1)
})

test('slotted buttons retain their element and status labels', () => {
  render(
    <Button asChild status="done" doneLabel="Completed">
      <a href="#">Complete</a>
    </Button>,
  )
  expect(
    screen.getByRole('link', { name: 'Completed' }).getAttribute('href'),
  ).toBe('#')
})
