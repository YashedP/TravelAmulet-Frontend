import { hasProblemCode } from '@/lib/api/problem'

export const goalCreationConflictMessage =
  'Your goal limit changed while this goal was being created. Review your current goals and try again.'

export function isGoalCreationConflict(error: unknown) {
  return hasProblemCode(error, 'goal_creation_conflict')
}
