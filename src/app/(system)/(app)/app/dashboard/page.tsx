import { DashboardView } from '@/components/goals/dashboard-view'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Dashboard',
  description: 'Protected dashboard summary for goals and recent activity.',
  path: frontendPaths.appDashboard,
})

export default function DashboardPage() {
  return <DashboardView />
}
