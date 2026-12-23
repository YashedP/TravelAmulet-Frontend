import type {
  Goal,
  GoalEntry,
  GoalSort,
  SessionResponse,
} from '@/lib/api/types'
import { isBillingEnabled } from '@/lib/billing/availability'

export const goalSortValues = ['recent', 'progress', 'title'] as const
export const goalTotalSteps = 100
export const unlimitedGoalLimit = -1
const freeGoalLimit = 3
const proGoalLimit = 25

export function normalizeGoalSort(value: string | string[] | undefined) {
  const candidate = Array.isArray(value) ? value[0] : value

  return goalSortValues.includes(candidate as GoalSort)
    ? (candidate as GoalSort)
    : 'recent'
}

export function goalProgressValue(goal: Goal) {
  return Math.min(Math.max(goal.current_step, 0), goalTotalSteps)
}

export function goalProgressPercent(goal: Goal) {
  return (goalProgressValue(goal) / goalTotalSteps) * 100
}

export function goalStepValues() {
  return Array.from({ length: goalTotalSteps }, (_, index) => index + 1)
}

export function goalEntryByStep(entries: GoalEntry[]) {
  return new Map(entries.map((entry) => [entry.step, entry]))
}

export function goalEntriesWithNotes(entries: GoalEntry[]) {
  return entries.filter((entry) => entry.completed && entry.note.trim() !== '')
}

export function latestCompletedStep(goal: Goal) {
  return goalProgressValue(goal)
}

export function activeGoalCount(goals: Goal[]) {
  return goals.filter((goal) => goal.status === 'active').length
}

export function completedGoalCount(goals: Goal[]) {
  return goals.filter((goal) => goal.status === 'completed').length
}

export function canCreateGoal(goals: Goal[], session: SessionResponse) {
  const limit = session.entitlements.goal_limit

  return limit === unlimitedGoalLimit || activeGoalCount(goals) < limit
}

export function goalLimitReached(goals: Goal[], session: SessionResponse) {
  const limit = session.entitlements.goal_limit

  return limit !== unlimitedGoalLimit && activeGoalCount(goals) >= limit
}

export function currentGoalLimitPlanLabel(session: SessionResponse) {
  switch (session.entitlements.goal_limit) {
    case freeGoalLimit:
      return 'free'
    case proGoalLimit:
      return 'pro'
    case unlimitedGoalLimit:
      return 'enterprise'
    default:
      return 'current'
  }
}

export function goalLimitUpgradePlanLabel(session: SessionResponse) {
  if (!isBillingEnabled(session)) {
    return undefined
  }

  switch (session.entitlements.goal_limit) {
    case freeGoalLimit:
      return 'Pro'
    case proGoalLimit:
      return 'Enterprise'
    default:
      return undefined
  }
}

export function goalLimitUpgradeBenefitLabel(session: SessionResponse) {
  const upgradePlan = goalLimitUpgradePlanLabel(session)

  switch (upgradePlan) {
    case 'Pro':
      return '25 goals'
    case 'Enterprise':
      return 'unlimited goals'
    default:
      return 'more goals'
  }
}

export function goalLimitUpgradeActionLabel(session: SessionResponse) {
  if (!isBillingEnabled(session)) {
    return 'Goal Limit Reached'
  }

  const upgradePlan = goalLimitUpgradePlanLabel(session)

  return upgradePlan ? `Upgrade to ${upgradePlan}` : 'View billing'
}

export function goalLimitUpgradeLinkLabel(session: SessionResponse) {
  const upgradePlan = goalLimitUpgradePlanLabel(session)

  return upgradePlan ? `upgrade to ${upgradePlan}` : 'review billing options'
}

export function goalLimitUpgradeToastDescription(session?: SessionResponse) {
  if (!session) {
    return 'You cannot create another goal at the current limit.'
  }

  if (!isBillingEnabled(session)) {
    return 'Complete or delete an active goal before creating another.'
  }

  const upgradePlan = goalLimitUpgradePlanLabel(session)

  if (!upgradePlan) {
    return 'Upgrade your plan to create more goals.'
  }

  return `Upgrade to ${upgradePlan} for ${goalLimitUpgradeBenefitLabel(session)}.`
}

export function goalLimitToastTitle(session?: SessionResponse) {
  return isBillingEnabled(session) ? 'Upgrade Required' : 'Goal Limit Reached'
}

export function pluralize(word: string, count: number) {
  return count === 1 ? word : `${word}s`
}
