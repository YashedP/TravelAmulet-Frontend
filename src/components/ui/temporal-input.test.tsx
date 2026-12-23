import { expect, test } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { createRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Controller, useForm } from 'react-hook-form'

import { TemporalInput, type TemporalInputType } from './temporal-input'

function Controlled({
  type = 'datetime-local',
  initial = '',
}: {
  type?: TemporalInputType
  initial?: string
}) {
  const [value, setValue] = useState(initial)
  return (
    <TemporalInput
      aria-label="When"
      name="when"
      type={type}
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  )
}

const visible = () =>
  screen.getByRole('combobox', { name: 'When' }) as HTMLInputElement
const native = () =>
  document.querySelector<HTMLInputElement>('input[data-picked]')!

test('uses the mock empty text, preserves contextual copy, and keeps real fields hidden', () => {
  render(
    <>
      <TemporalInput aria-label="Date" type="date" value="" readOnly />
      <TemporalInput aria-label="Time" type="time" value="" readOnly />
      <TemporalInput
        aria-label="Date time"
        type="datetime-local"
        value=""
        readOnly
      />
      <TemporalInput
        aria-label="Pause"
        type="datetime-local"
        value=""
        emptyLabel="Select pause end"
        readOnly
      />
    </>,
  )
  for (const placeholder of [
    'Select date',
    'Select time',
    'Select date and time',
    'Select pause end',
  ])
    expect(screen.getByPlaceholderText(placeholder).getAttribute('type')).toBe(
      'text',
    )
  expect(document.querySelectorAll('input[data-picked][hidden]').length).toBe(4)
  expect(document.querySelectorAll('svg.lucide').length).toBe(4)
})

test('forwards its native ref, preserves attributes, and gives the stand-in its label and invalid state', () => {
  const ref = createRef<HTMLInputElement>()
  render(
    <form>
      <label htmlFor="when">When</label>
      <TemporalInput
        ref={ref}
        id="when"
        name="when"
        aria-invalid
        required
        min="08:00"
        max="18:00"
        step={60}
        type="time"
        value="09:30"
        disabled
      />
    </form>,
  )
  expect(ref.current).toBe(native())
  expect(ref.current?.type).toBe('time')
  expect(ref.current?.min).toBe('08:00')
  expect(ref.current?.max).toBe('18:00')
  expect(ref.current?.step).toBe('60')
  expect(ref.current?.required).toBe(true)
  expect(visible().disabled).toBe(true)
  expect(visible().classList.contains('is-invalid')).toBe(true)
  fireEvent.click(visible())
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('typing updates the window, emits real events, and preserves the editing text until Enter', () => {
  render(<Controlled />)
  const events: string[] = []
  native().addEventListener('input', () => events.push('input'))
  native().addEventListener('change', () => events.push('change'))
  visible().focus()
  fireEvent.input(visible(), { target: { value: 'dec' } })
  expect(
    screen.getByRole('button', { name: /December.*choose a month/ }),
  ).toBeTruthy()
  expect(native().value).toBe('')
  fireEvent.input(visible(), { target: { value: 'dec 12 2027 4pm' } })
  expect(native().value).toBe('2027-12-12T16:00')
  expect(visible().value).toBe('dec 12 2027 4pm')
  expect(events).toEqual(['input', 'change'])
  fireEvent.keyDown(visible(), { key: 'Enter' })
  expect(visible().value).toBe('Dec 12, 2027, 4:00 PM')
  expect(visible().getAttribute('aria-expanded')).toBe('false')
})

test('invalid text restores the previous value on blur or Escape; empty optional text clears', () => {
  render(<Controlled type="date" initial="2027-12-12" />)
  visible().focus()
  fireEvent.input(visible(), { target: { value: 'nonsense' } })
  fireEvent.blur(visible())
  expect(native().value).toBe('2027-12-12')
  expect(visible().value).toBe('Dec 12, 2027')
  visible().focus()
  fireEvent.input(visible(), { target: { value: 'nonsense' } })
  fireEvent.keyDown(visible(), { key: 'Escape' })
  expect(visible().value).toBe('Dec 12, 2027')
  fireEvent.input(visible(), { target: { value: '' } })
  fireEvent.keyDown(visible(), { key: 'Enter' })
  expect(native().value).toBe('')
})

test('day selection closes date-only windows and date-time selection starts at 9 AM and stays open', () => {
  const { unmount } = render(<Controlled type="date" initial="2027-12-12" />)
  fireEvent.click(visible())
  expect(screen.getAllByRole('gridcell')).toHaveLength(42)
  fireEvent.click(screen.getByRole('gridcell', { name: 'December 13, 2027' }))
  expect(native().value).toBe('2027-12-13')
  expect(visible().getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(visible())
  unmount()
  render(<Controlled />)
  fireEvent.input(visible(), { target: { value: 'dec 12 2027' } })
  expect(native().value).toBe('2027-12-12T09:00')
  expect(visible().getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(visible().getAttribute('aria-expanded')).toBe('false')
})

test('month/year title buttons show twelve choices and keep selection separate from navigation', () => {
  render(<Controlled type="date" initial="2027-12-12" />)
  fireEvent.click(visible())
  fireEvent.click(
    screen.getByRole('button', { name: 'December 2027, choose a month' }),
  )
  expect(document.querySelectorAll('[data-month]')).toHaveLength(12)
  fireEvent.click(screen.getByRole('button', { name: '2027, choose a year' }))
  expect(document.querySelectorAll('[data-year]')).toHaveLength(12)
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('2032 – 2043')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '2035' }))
  fireEvent.click(screen.getByRole('button', { name: 'Feb' }))
  expect(
    screen.getByRole('button', { name: 'February 2035, choose a month' }),
  ).toBeTruthy()
  expect(native().value).toBe('2027-12-12')
})

test('date-grid keys move focus, turn months, and respect min/max day disabling', () => {
  render(
    <TemporalInput
      aria-label="When"
      type="date"
      value="2027-12-12"
      min="2027-12-10"
      max="2027-12-20"
      readOnly={false}
      onChange={() => {}}
    />,
  )
  fireEvent.keyDown(visible(), { key: 'ArrowDown' })
  expect(document.activeElement?.getAttribute('data-day')).toBe('2027-12-12')
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
  expect(document.activeElement?.getAttribute('data-day')).toBe('2027-12-13')
  fireEvent.keyDown(document.activeElement!, { key: 'End' })
  expect(document.activeElement?.getAttribute('data-day')).toBe('2027-12-18')
  expect(
    (
      screen.getByRole('gridcell', {
        name: 'December 9, 2027',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true)
  expect(
    (
      screen.getByRole('gridcell', {
        name: 'December 21, 2027',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true)
})

function Bounded({
  type = 'date',
  initial,
  min,
  max,
}: {
  type?: TemporalInputType
  initial: string
  min?: string
  max?: string
}) {
  const [value, setValue] = useState(initial)
  return (
    <TemporalInput
      aria-label="When"
      type={type}
      value={value}
      min={min}
      max={max}
      onChange={(e) => setValue(e.target.value)}
    />
  )
}

test('a typed date before min is refused like a disabled day and the previous value comes back', () => {
  render(<Bounded initial="2027-12-12" min="2027-12-10" max="2027-12-20" />)
  const changes: string[] = []
  native().addEventListener('change', () => changes.push(native().value))
  visible().focus()
  fireEvent.input(visible(), { target: { value: '3/5/2027' } })
  // the window turns to the typed month, but nothing in it is picked
  expect(
    screen.getByRole('button', { name: /March 2027.*choose a month/ }),
  ).toBeTruthy()
  expect(native().value).toBe('2027-12-12')
  expect(
    screen
      .getByRole('gridcell', { name: 'March 5, 2027' })
      .getAttribute('aria-selected'),
  ).toBe('false')
  fireEvent.blur(visible())
  expect(native().value).toBe('2027-12-12')
  expect(visible().value).toBe('Dec 12, 2027')
  expect(changes).toEqual([])
})

test('a typed date after max is refused on Enter; one inside the range is taken', () => {
  render(<Bounded initial="2027-12-12" min="2027-12-10" max="2027-12-20" />)
  visible().focus()
  fireEvent.input(visible(), { target: { value: 'dec 25 2027' } })
  expect(native().value).toBe('2027-12-12')
  fireEvent.keyDown(visible(), { key: 'Enter' })
  expect(visible().value).toBe('Dec 12, 2027')
  visible().focus()
  fireEvent.input(visible(), { target: { value: 'dec 15 2027' } })
  expect(native().value).toBe('2027-12-15')
  fireEvent.keyDown(visible(), { key: 'Enter' })
  expect(visible().value).toBe('Dec 15, 2027')
})

test('a typed date and time is held to a min that carries a time', () => {
  render(
    <Bounded
      type="datetime-local"
      initial="2027-12-12T16:00"
      min="2027-12-12T10:00"
    />,
  )
  visible().focus()
  fireEvent.input(visible(), { target: { value: 'dec 12 2027 9am' } })
  expect(native().value).toBe('2027-12-12T16:00')
  fireEvent.input(visible(), { target: { value: 'dec 12 2027 11am' } })
  expect(native().value).toBe('2027-12-12T11:00')
})

test('time fields wrap on arrows, select AM/PM, and offer all half hours', () => {
  render(<Controlled type="time" initial="11:59" />)
  fireEvent.keyDown(visible(), { key: 'ArrowDown' })
  const hour = screen.getByRole('textbox', { name: 'Hour' })
  const minute = screen.getByRole('textbox', { name: 'Minute' })
  fireEvent.keyDown(hour, { key: 'ArrowUp' })
  expect(native().value).toBe('00:59')
  fireEvent.keyDown(minute, { key: 'ArrowUp' })
  expect(native().value).toBe('00:00')
  fireEvent.click(screen.getByRole('button', { name: 'PM' }))
  expect(native().value).toBe('12:00')
  expect(screen.getAllByRole('option')).toHaveLength(48)
  fireEvent.click(screen.getByRole('option', { name: '4:30 PM' }))
  expect(native().value).toBe('16:30')
  expect(visible().getAttribute('aria-expanded')).toBe('false')
})

test('stays open on resize and scroll; outside clicks close and required fields omit Clear', () => {
  render(
    <TemporalInput
      aria-label="When"
      required
      type="date"
      value="2027-12-12"
      onChange={() => {}}
    />,
  )
  fireEvent.click(visible())
  const dialog = screen.getByRole('dialog')
  fireEvent.resize(window)
  fireEvent.scroll(window)
  expect(screen.getByRole('dialog')).toBe(dialog)
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  fireEvent.click(document.body)
  expect(visible().getAttribute('aria-expanded')).toBe('false')
  // a click elsewhere closes the window without pulling focus back to the field
  expect(document.activeElement).not.toBe(visible())
})

test('works with react-hook-form and mounts inside Radix dialog focus and dismissal boundaries', () => {
  const ref = createRef<HTMLFormElement>()
  function Form() {
    const { control } = useForm({ defaultValues: { when: '2027-12-12T16:00' } })
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content aria-describedby={undefined}>
            <Dialog.Title>Form</Dialog.Title>
            <form ref={ref}>
              <Controller
                name="when"
                control={control}
                render={({ field }) => (
                  <TemporalInput
                    {...field}
                    aria-label="When"
                    type="datetime-local"
                  />
                )}
              />
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }
  render(<Form />)
  fireEvent.click(visible())
  const popup = document.querySelector('.when-pop')!
  expect(popup.parentElement?.getAttribute('role')).toBe('dialog')
  const hour = screen.getByRole('textbox', { name: 'Hour' })
  hour.focus()
  expect(document.activeElement).toBe(hour)
  fireEvent.input(hour, { target: { value: '5' } })
  expect(new FormData(ref.current!).get('when')).toBe('2027-12-12T17:00')
  fireEvent.keyDown(hour, { key: 'Escape' })
  expect(screen.getByRole('dialog', { name: 'Form' })).toBeTruthy()
  expect(visible().getAttribute('aria-expanded')).toBe('false')
})

test('redirects native ref focus and forwards blur to react-hook-form style handlers', () => {
  const ref = createRef<HTMLInputElement>()
  let target: EventTarget | undefined
  render(
    <TemporalInput
      ref={ref}
      aria-label="When"
      type="time"
      value="16:00"
      onChange={() => {}}
      onBlur={(event) => {
        target = event.target
      }}
    />,
  )
  ref.current!.focus()
  expect(document.activeElement).toBe(visible())
  fireEvent.blur(visible())
  expect(target).toBe(ref.current!)
})

test('typing a two-digit hour advances to minutes and normalizes digits on blur', () => {
  render(<Controlled type="time" />)
  fireEvent.click(visible())
  const hour = screen.getByRole('textbox', { name: 'Hour' }) as HTMLInputElement
  const minute = screen.getByRole('textbox', {
    name: 'Minute',
  }) as HTMLInputElement
  hour.focus()
  fireEvent.input(hour, { target: { value: '10' } })
  expect(document.activeElement).toBe(minute)
  expect(native().value).toBe('10:00')
  fireEvent.input(minute, { target: { value: '7' } })
  fireEvent.blur(minute)
  expect(minute.value).toBe('07')
  expect(native().value).toBe('10:07')
  fireEvent.keyDown(minute, { key: 'Enter' })
  expect(visible().value).toBe('10:07 AM')
  expect(visible().getAttribute('aria-expanded')).toBe('false')
})

test('supports every date-grid navigation key across month and year boundaries', () => {
  render(<Controlled type="date" initial="2027-12-12" />)
  fireEvent.keyDown(visible(), { key: 'ArrowDown' })
  for (const [key, date] of [
    ['ArrowUp', '2027-12-05'],
    ['ArrowDown', '2027-12-12'],
    ['ArrowRight', '2027-12-13'],
    ['Home', '2027-12-12'],
    ['End', '2027-12-18'],
    ['PageDown', '2028-01-18'],
    ['PageUp', '2027-12-18'],
    ['ArrowLeft', '2027-12-17'],
  ]) {
    fireEvent.keyDown(document.activeElement!, { key })
    expect(document.activeElement?.getAttribute('data-day')).toBe(date)
  }
  expect(native().value).toBe('2027-12-12')
})

test('a month step from a day the next month lacks lands on its last day', () => {
  render(<Controlled type="date" initial="2027-12-31" />)
  fireEvent.keyDown(visible(), { key: 'ArrowDown' })
  expect(document.activeElement?.getAttribute('data-day')).toBe('2027-12-31')
  fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })
  expect(document.activeElement?.getAttribute('data-day')).toBe('2027-11-30')
  fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })
  expect(document.activeElement?.getAttribute('data-day')).toBe('2027-12-30')
})

test('leaving the field for another one keeps focus there; Escape on a closed field puts back its value', () => {
  render(
    <>
      <Controlled type="date" initial="2027-12-12" />
      <input aria-label="Next" />
    </>,
  )
  const next = screen.getByRole('textbox', { name: 'Next' })
  visible().focus()
  fireEvent.click(visible())
  expect(visible().getAttribute('aria-expanded')).toBe('true')
  fireEvent.blur(visible(), { relatedTarget: next })
  next.focus()
  expect(visible().getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(next)
  visible().focus()
  fireEvent.keyDown(visible(), { key: 'Escape' })
  visible().value = 'nonsense'
  fireEvent.keyDown(visible(), { key: 'Escape' })
  expect(visible().value).toBe('Dec 12, 2027')
})
