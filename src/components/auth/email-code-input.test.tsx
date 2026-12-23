import { expect, mock, test } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { EmailCodeInput } from './email-code-input'

function Code({
  complete = () => undefined,
}: {
  complete?: (code: string) => void
}) {
  const [value, setValue] = useState('')
  return (
    <>
      <label htmlFor="code">Email code</label>
      <EmailCodeInput
        id="code"
        value={value}
        onChange={setValue}
        onComplete={complete}
      />
    </>
  )
}

test('uses one input with eight wells and replaces the selected well', async () => {
  const user = userEvent.setup()
  const { container } = render(<Code />)
  const input = screen.getByLabelText('Email code') as HTMLInputElement
  expect(container.querySelectorAll('input')).toHaveLength(1)
  expect(
    container.querySelectorAll('[data-slot="input-otp-slot"]'),
  ).toHaveLength(8)
  expect(input.autocomplete).toBe('one-time-code')
  await user.type(input, 'abcd')
  expect(input.value).toBe('ABCD')
  await user.keyboard('{Home}{ArrowRight}9')
  expect(input.value).toBe('A9CD')
  expect(input.selectionStart).toBe(2)
  await user.keyboard('{Backspace}')
  expect(input.value).toBe('A9D')
  expect(input.selectionStart).toBe(2)
  await user.keyboard('{End}{ArrowDown}{Delete}')
  expect(input.value).toBe('A9D')
  await user.keyboard('{Backspace}')
  expect(input.value).toBe('A9')
})

test('places the cursor on a pointed well, clamps empty wells, and normalizes paste from the start', async () => {
  const user = userEvent.setup()
  const complete = mock()
  const { container } = render(<Code complete={complete} />)
  const input = screen.getByLabelText('Email code') as HTMLInputElement
  await user.type(input, 'ABCD')
  await user.click(container.querySelector('[data-otp-index="1"]')!)
  expect(input.selectionStart).toBe(1)
  await user.paste('k7q2-mx9p')
  expect(input.value).toBe('K7Q2MX9P')
  expect(input.selectionStart).toBe(7)
  expect(complete).toHaveBeenCalledTimes(1)
  await user.paste('invalid-code!')
  expect(input.value).toBe('K7Q2MX9P')
})

test('inserts part of a code at the well you are on', async () => {
  const user = userEvent.setup()
  const { container } = render(<Code />)
  const input = screen.getByLabelText('Email code') as HTMLInputElement
  await user.type(input, 'AB')
  await user.click(container.querySelector('[data-otp-index="1"]')!)
  await user.paste('x-9')
  expect(input.value).toBe('AX9B')
  expect(input.selectionStart).toBe(3)
})

test('accepts phone and autofill input without key events and filters the existing alphabet', () => {
  const complete = mock()
  render(<Code complete={complete} />)
  const input = screen.getByLabelText('Email code') as HTMLInputElement
  fireEvent.change(input, { target: { value: 'k7q2 mx9p' } })
  expect(input.value).toBe('K7Q2MX9P')
  expect(complete).toHaveBeenCalledWith('K7Q2MX9P')
  fireEvent.change(input, { target: { value: 'ILOU!a12' } })
  expect(input.value).toBe('A12')
})

test('removes the active well and caret while verification disables the field', async () => {
  const user = userEvent.setup()
  const change = mock(),
    complete = mock()
  const { container, rerender } = render(
    <EmailCodeInput
      id="disabled-code"
      value=""
      onChange={change}
      onComplete={complete}
    />,
  )
  await user.click(container.querySelector('[data-otp-index="0"]')!)
  expect(container.querySelector('.system-otp-caret')).toBeTruthy()
  rerender(
    <EmailCodeInput
      id="disabled-code"
      value=""
      disabled
      onChange={change}
      onComplete={complete}
    />,
  )
  expect(container.querySelector('.system-otp-caret')).toBeNull()
  expect(container.querySelector('[data-active="true"]')).toBeNull()
})

test('hides the real input under the wells and puts the invalid edge on every well', () => {
  const { container } = render(
    <EmailCodeInput
      id="invalid-code"
      value="AB"
      invalid
      onChange={() => undefined}
      onComplete={() => undefined}
    />,
  )
  const input = container.querySelector('input')!
  // the input is drawn by the wells wherever the field is used (auth panel or a Settings dialog)
  expect(input.className).toContain('opacity-0')
  expect(input.className).toContain('absolute')
  expect(input.getAttribute('aria-invalid')).toBe('true')
  const slots = container.querySelectorAll('[data-slot="input-otp-slot"]')
  expect(slots).toHaveLength(8)
  for (const slot of slots)
    expect(slot.getAttribute('aria-invalid')).toBe('true')
  expect(container.querySelector('.code')!.classList.contains('bad')).toBe(true)
})

test('returns to the first well when a refused code is cleared from outside', async () => {
  const user = userEvent.setup()
  const props = {
    id: 'cleared',
    onChange: () => undefined,
    onComplete: () => undefined,
  }
  const { container, rerender } = render(
    <EmailCodeInput {...props} value="ABCDEFG" />,
  )
  await user.click(container.querySelector('[data-otp-index="6"]')!)
  await user.keyboard('{End}')
  rerender(<EmailCodeInput {...props} value="" />)
  expect(
    container
      .querySelector('[data-active="true"]')
      ?.getAttribute('data-otp-index'),
  ).toBe('0')
})
