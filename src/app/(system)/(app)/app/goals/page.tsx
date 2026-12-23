import { GoalsPageView } from '@/components/goals/goals-page-view'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Goals',
  description: 'Law of 100 goals list and creation workflow.',
  path: frontendPaths.appGoals,
})

// The order is read in the browser, so this page stays static and the sidebar
// can load it ahead (AGENTS.md, Link Prefetch Rules).
export default function GoalsPage() {
  return <GoalsPageView />
}
