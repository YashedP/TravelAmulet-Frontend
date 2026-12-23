import { expect, mock, test } from 'bun:test'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TimezoneCombobox } from '@/components/ui/timezone-combobox'

test('searches and selects a canonical timezone', async () => {
  const user = userEvent.setup()
  const onValueChange = mock()
  render(
    <TimezoneCombobox
      id="timezone"
      value="America/New_York"
      onValueChange={onValueChange}
      aria-label="Home timezone"
    />,
  )

  await user.click(screen.getByRole('button', { name: 'Home timezone' }))
  const search = screen.getByRole('combobox', { name: 'Search timezones' })
  await user.type(search, 'tokyo')

  const option = screen.getByRole('option', { name: /Asia\/Tokyo/i })
  await user.click(option)

  expect(onValueChange).toHaveBeenCalledWith('Asia/Tokyo')
  expect(screen.queryByRole('listbox')).toBeNull()
})

test('supports keyboard selection and does not submit arbitrary search text', async () => {
  const user = userEvent.setup()
  const onValueChange = mock()
  render(
    <TimezoneCombobox
      id="timezone-keyboard"
      value="America/New_York"
      onValueChange={onValueChange}
      aria-label="Home timezone"
    />,
  )

  await user.click(screen.getByRole('button', { name: 'Home timezone' }))
  const search = screen.getByRole('combobox', { name: 'Search timezones' })
  await user.type(search, 'not a real timezone{Enter}')
  expect(onValueChange).not.toHaveBeenCalled()
  expect(screen.getByText('No timezones match that search.')).toBeTruthy()

  await user.clear(search)
  await user.type(search, 'london{Enter}')
  expect(onValueChange).toHaveBeenCalledWith('Europe/London')
})
