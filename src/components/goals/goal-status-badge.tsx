import { State } from '@/components/ui/state'
import type { Goal } from '@/lib/api/types'

type GoalStatusBadgeProps = {
  status: Goal['status']
}

export function GoalStatusBadge({ status }: GoalStatusBadgeProps) {
  return <State kind={status} />
}

/**
 * The state in a list's row. Active is the usual case, so it is not drawn; a
 * screen reader still hears it.
 */
export function GoalRowState({ status }: GoalStatusBadgeProps) {
  if (status === 'active') return <span className="sr-only">Active</span>
  return <GoalStatusBadge status={status} />
}
