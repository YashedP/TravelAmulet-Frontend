import { frontendPaths } from '@/config/paths'

/**
 * Settings, one section at a time: each section's name, what its address
 * says (`?tab=`, none for the first) and the settings in it, which links name
 * in their fragment (`#sessions`).
 */
export const settingsSections = [
  {
    tab: 'account',
    label: 'Account',
    ids: ['profile', 'avatar', 'email', 'methods', 'danger'],
  },
  { tab: 'sessions', label: 'Sessions', ids: ['sessions'] },
  { tab: 'api-credentials', label: 'API keys', ids: ['api'] },
] as const

export type SettingsTab = (typeof settingsSections)[number]['tab']

/** The section an address asks for; anything it does not know is the first. */
export function settingsTab(value: string | null): SettingsTab {
  return settingsSections.find(({ tab }) => tab === value)?.tab ?? 'account'
}

export function settingsTabUrl(tab: SettingsTab) {
  return tab === 'account'
    ? frontendPaths.appSettings
    : `${frontendPaths.appSettings}?tab=${tab}`
}

/** The section that holds a setting named by a link's fragment, or null. */
export function settingsTabOf(fragment: string): SettingsTab | null {
  return (
    settingsSections.find(({ ids }) =>
      (ids as readonly string[]).includes(fragment),
    )?.tab ?? null
  )
}
