import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'
import { SettingsView } from '@/components/settings/settings-view'

export const metadata = buildPageMetadata({
  title: 'Settings',
  description: 'Manage account profile, security, avatar, and sign-in methods.',
  path: frontendPaths.appSettings,
})

export default function SettingsPage() {
  return <SettingsView />
}
