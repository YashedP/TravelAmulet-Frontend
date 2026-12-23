import { expect, test } from 'bun:test'

import {
  settingsSections,
  settingsTab,
  settingsTabOf,
  settingsTabUrl,
} from './settings-navigation'

test('every section has an address that leads back to it', () => {
  for (const { tab } of settingsSections) {
    const url = new URL(settingsTabUrl(tab), 'https://example.com')
    expect(settingsTab(url.searchParams.get('tab'))).toBe(tab)
  }
  expect(settingsTabUrl('account')).toBe('/app/settings')
})

test('an address it does not know, or an old one, opens Account', () => {
  // profile and security are the names of tabs Settings had before
  for (const old of [null, 'unknown', 'profile', 'security'])
    expect(settingsTab(old)).toBe('account')
})

test('a link to one setting opens the section that holds it', () => {
  for (const id of ['profile', 'avatar', 'email', 'methods', 'danger'])
    expect(settingsTabOf(id)).toBe('account')
  expect(settingsTabOf('sessions')).toBe('sessions')
  expect(settingsTabOf('api')).toBe('api-credentials')
  expect(settingsTabOf('nowhere')).toBeNull()
})
