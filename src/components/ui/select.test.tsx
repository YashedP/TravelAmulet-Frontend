import { expect, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRef, useState } from 'react'
import { useForm } from 'react-hook-form'

import { Select } from './select'

const options = (
  <>
    <option value="one">One</option>
    <optgroup label="Group">
      <option disabled value="two">
        Two
      </option>
      <option value="three">Three</option>
    </optgroup>
    <option value="four">Four</option>
  </>
)

test('keeps a hidden native select, forwards its ref, and associates labels with the stand-in', () => {
  const ref = createRef<HTMLSelectElement>()
  render(
    <form>
      <label htmlFor="pick">Choice</label>
      <Select
        id="pick"
        ref={ref}
        name="choice"
        required
        auto
        aria-invalid
        defaultValue="three"
      >
        {options}
      </Select>
    </form>,
  )
  const button = screen.getByRole('combobox', { name: 'Choice' })
  expect(ref.current?.tagName).toBe('SELECT')
  expect(ref.current?.hidden).toBe(true)
  expect(ref.current?.required).toBe(true)
  expect(ref.current?.getAttribute('aria-invalid')).toBe('true')
  expect(button.className).toBe('select pick auto')
  expect(button.textContent).toBe('Three')
  expect(new FormData(ref.current!.form!).get('choice')).toBe('three')
})

test('selects with real input/change events and updates controlled state', () => {
  const events: string[] = []
  const ref = createRef<HTMLSelectElement>()
  function Controlled() {
    const [value, setValue] = useState('one')
    return (
      <Select
        ref={ref}
        aria-label="Choice"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      >
        {options}
      </Select>
    )
  }
  render(<Controlled />)
  ref.current!.addEventListener('input', () => events.push('input'))
  ref.current!.addEventListener('change', () => events.push('change'))
  fireEvent.click(screen.getByRole('combobox', { name: 'Choice' }))
  expect(
    screen.getByRole('option', { name: 'Two' }).getAttribute('disabled'),
  ).not.toBeNull()
  fireEvent.click(screen.getByRole('option', { name: 'Three' }))
  expect(ref.current?.value).toBe('three')
  expect(screen.getByRole('combobox').textContent).toBe('Three')
  expect(events).toEqual(['input', 'change'])
  expect(document.activeElement).toBe(screen.getByRole('combobox'))
})

test('supports arrows, Home, End, type-to-jump, Enter, Escape, and ignores disabled options', () => {
  render(
    <Select aria-label="Choice" defaultValue="one">
      {options}
    </Select>,
  )
  const trigger = screen.getByRole('combobox')
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const list = screen.getByRole('listbox')
  expect(document.activeElement?.textContent).toBe('One')
  fireEvent.keyDown(list, { key: 'ArrowDown' })
  expect(document.activeElement?.textContent).toBe('Three')
  fireEvent.keyDown(list, { key: 'End' })
  expect(document.activeElement?.textContent).toBe('Four')
  fireEvent.keyDown(list, { key: 'Home' })
  expect(document.activeElement?.textContent).toBe('One')
  fireEvent.keyDown(list, { key: 't' })
  expect(document.activeElement?.textContent).toBe('Three')
  fireEvent.keyDown(list, { key: 'Enter' })
  expect(trigger.textContent).toBe('Three')
  fireEvent.click(trigger)
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger)
})

test('stays open on resize/scroll, uses composedPath, and cleans up on unmount', () => {
  const { unmount } = render(<Select aria-label="Choice">{options}</Select>)
  fireEvent.click(screen.getByRole('combobox'))
  const list = screen.getByRole('listbox')
  fireEvent.resize(window)
  fireEvent.scroll(window)
  expect(screen.getByRole('listbox')).toBe(list)
  const event = new MouseEvent('click', { bubbles: true })
  Object.defineProperty(event, 'composedPath', {
    value: () => [list, document.body, document],
  })
  document.body.dispatchEvent(event)
  expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe(
    'true',
  )
  fireEvent.click(document.body)
  expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe(
    'false',
  )
  unmount()
  expect(document.querySelector('.float')).toBeNull()
})

test('supports register and native form data, and disabled option groups', () => {
  const ref = createRef<HTMLFormElement>()
  function Registered() {
    const { register } = useForm({ defaultValues: { choice: 'one' } })
    return (
      <form ref={ref}>
        <Select {...register('choice')} aria-label="Choice">
          {options}
          <optgroup disabled label="Unavailable">
            <option value="five">Five</option>
          </optgroup>
        </Select>
      </form>
    )
  }
  render(<Registered />)
  fireEvent.click(screen.getByRole('combobox'))
  expect(
    (screen.getByRole('option', { name: 'Five' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true)
  fireEvent.click(screen.getByRole('option', { name: 'Four' }))
  expect(new FormData(ref.current!).get('choice')).toBe('four')
})

test('does not open a disabled select', () => {
  render(
    <Select aria-label="Choice" disabled>
      {options}
    </Select>,
  )
  fireEvent.click(screen.getByRole('combobox'))
  expect(screen.queryByRole('listbox')).toBeNull()
})

test('distinguishes options with duplicate values and redirects native ref focus to the stand-in', () => {
  const ref = createRef<HTMLSelectElement>()
  render(
    <Select ref={ref} aria-label="Choice">
      <option value="same">First</option>
      <option value="same">Second</option>
    </Select>,
  )
  ref.current!.focus()
  expect(document.activeElement).toBe(screen.getByRole('combobox'))
  fireEvent.click(screen.getByRole('combobox'))
  fireEvent.click(screen.getByRole('option', { name: 'Second' }))
  expect(ref.current!.selectedIndex).toBe(1)
  expect(screen.getByRole('combobox').textContent).toBe('Second')
})

test('follows values set without an event, as react-hook-form setValue and reset do', () => {
  let form: ReturnType<typeof useForm<{ choice: string }>> | undefined
  function Registered() {
    form = useForm({ defaultValues: { choice: 'one' } })
    return (
      <Select {...form.register('choice')} aria-label="Choice">
        {options}
      </Select>
    )
  }
  render(<Registered />)
  const button = screen.getByRole('combobox')
  expect(button.textContent).toBe('One')
  act(() => form!.setValue('choice', 'four'))
  expect(button.textContent).toBe('Four')
  act(() => form!.reset({ choice: 'three' }))
  expect(button.textContent).toBe('Three')
})

test('opening the list is not leaving the field; a click elsewhere is', () => {
  const blurs: string[] = []
  render(
    <Select aria-label="Choice" onBlur={() => blurs.push('blur')}>
      {options}
    </Select>,
  )
  const button = screen.getByRole('combobox')
  button.focus()
  fireEvent.click(button)
  expect(document.activeElement?.getAttribute('role')).toBe('option')
  expect(blurs).toEqual([])
  fireEvent.click(document.body)
  ;(document.activeElement as HTMLElement).blur()
  return new Promise<void>((done) =>
    setTimeout(() => {
      expect(blurs).toEqual(['blur'])
      done()
    }, 0),
  )
})

test('inside a dialog, the first press outside closes only the list; the next one closes the dialog', async () => {
  const { Dialog, DialogContent, DialogTitle } = await import('./dialog')
  function Form() {
    const [open, setOpen] = useState(true)
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Form</DialogTitle>
          <Select aria-label="Choice">{options}</Select>
        </DialogContent>
      </Dialog>
    )
  }
  render(<Form />)
  // Radix starts listening for outside presses a tick after it opens
  await act(() => new Promise((done) => setTimeout(done, 0)))
  const button = screen.getByRole('combobox')
  fireEvent.click(button)
  expect(button.getAttribute('aria-expanded')).toBe('true')
  const overlay = document.querySelector<HTMLElement>('.overlay')!
  fireEvent.pointerDown(overlay)
  fireEvent.click(overlay)
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('dialog', { name: 'Form' })).toBeTruthy()
  fireEvent.pointerDown(overlay)
  fireEvent.click(overlay)
  expect(screen.queryByRole('dialog', { name: 'Form' })).toBeNull()
})
