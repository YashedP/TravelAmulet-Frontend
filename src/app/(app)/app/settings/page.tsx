import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'
import { SettingsView } from '@/components/settings/settings-view'

export const metadata = buildPageMetadata({
  title: 'Account',
  description: 'Your name, email, sign-in methods, sessions and API keys.',
  path: frontendPaths.appSettings,
})

export default function SettingsPage() {
  return <SettingsView />
}
