import { GoalDetailView } from '@/components/goals/goal-detail-view'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

type GoalDetailPageProps = {
  params: Promise<{
    id: string
  }>
}

export const metadata = buildPageMetadata({
  title: 'Goal Detail',
  description: 'Law of 100 goal detail workflow.',
  path: frontendPaths.appGoals,
})

export default async function GoalDetailPage({ params }: GoalDetailPageProps) {
  const { id } = await params

  return <GoalDetailView goalId={id} />
}
