import { WarmLink } from '@/components/warm-link'
import { frontendPaths } from '@/config/paths'
import type { Goal } from '@/lib/api/types'

import { GoalProgress } from './goal-progress'
import { GoalRowState } from './goal-status-badge'

type GoalCardProps = {
  goal: Goal
  /** Reads the goal ahead once the mouse rests on its row. */
  onWarm?: (id: string) => void
}

export function GoalCard({ goal, onWarm }: GoalCardProps) {
  return (
    <WarmLink
      href={frontendPaths.appGoal(goal.id)}
      className="goal-row"
      onWarm={() => onWarm?.(goal.id)}
    >
      <span className="goal-row-name">
        <span className="strong">{goal.title}</span>
        {goal.description && <span className="small">{goal.description}</span>}
      </span>
      <span className="goal-state">
        <GoalRowState status={goal.status} />
      </span>
      <GoalProgress goal={goal} />
    </WarmLink>
  )
}
