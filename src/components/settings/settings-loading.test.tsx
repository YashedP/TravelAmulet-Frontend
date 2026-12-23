import { expect, test } from 'bun:test'
import { render, screen } from '@testing-library/react'

import { SignInMethodsLoading } from './settings-loading'

test('draws a loading row only for the configured providers', () => {
  const { rerender } = render(<SignInMethodsLoading providers={[]} />)
  expect(screen.getByText('Email code')).toBeTruthy()
  expect(screen.getByText('Password')).toBeTruthy()
  expect(screen.queryByText('Google')).toBeNull()
  expect(screen.queryByText('GitHub')).toBeNull()

  rerender(<SignInMethodsLoading providers={['github']} />)
  expect(screen.queryByText('Google')).toBeNull()
  expect(screen.getByText('GitHub')).toBeTruthy()

  rerender(<SignInMethodsLoading />)
  expect(screen.getByText('Google')).toBeTruthy()
  expect(screen.getByText('GitHub')).toBeTruthy()
})
