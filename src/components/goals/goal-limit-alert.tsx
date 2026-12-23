import { TriangleAlert } from 'lucide-react'

import { WarmLink } from '@/components/warm-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { frontendPaths } from '@/config/paths'
import type { Goal, SessionResponse } from '@/lib/api/types'
import { isBillingEnabled } from '@/lib/billing/availability'

import {
  activeGoalCount,
  currentGoalLimitPlanLabel,
  goalLimitUpgradeBenefitLabel,
  goalLimitUpgradeLinkLabel,
  pluralize,
} from './goal-utils'

type GoalLimitAlertProps = {
  goals: Goal[]
  session: SessionResponse
}

export function GoalLimitAlert({ goals, session }: GoalLimitAlertProps) {
  const goalCount = activeGoalCount(goals)
  const goalLimit = session.entitlements.goal_limit
  const isOverLimit = goalCount > goalLimit

  if (!isBillingEnabled(session)) {
    return (
      <Alert variant="warning">
        <TriangleAlert />
        <AlertTitle>
          {isOverLimit ? 'Over Goal Limit' : 'Goal Limit Reached'}
        </AlertTitle>
        <AlertDescription>
          {isOverLimit
            ? `You have ${goalCount} active ${pluralize('goal', goalCount)}, above the current limit of ${goalLimit}. Existing goals remain accessible. Complete or delete active goals until you are below the limit before creating another.`
            : `You've reached the maximum of ${goalLimit} active ${pluralize('goal', goalLimit)}. Complete or delete an active goal before creating another.`}
        </AlertDescription>
      </Alert>
    )
  }

  const currentPlan = currentGoalLimitPlanLabel(session)
  const upgradeLabel = goalLimitUpgradeLinkLabel(session)
  const upgradeBenefit = goalLimitUpgradeBenefitLabel(session)

  return (
    <Alert variant="warning">
      <TriangleAlert />
      <AlertTitle>
        {isOverLimit ? 'Over Plan Limit' : 'Goal Limit Reached'}
      </AlertTitle>
      <AlertDescription>
        {isOverLimit ? (
          <>
            You have {goalCount} active {pluralize('goal', goalCount)} on the{' '}
            {currentPlan} plan (limit: {goalLimit}). Your existing goals remain
            accessible, but you need to{' '}
            <WarmLink
              href={frontendPaths.appBilling}
              className="goal-limit-link"
            >
              {upgradeLabel}
            </WarmLink>{' '}
            to create new ones.
          </>
        ) : (
          <>
            You&apos;ve reached the maximum of {goalLimit}{' '}
            {pluralize('goal', goalLimit)} on the {currentPlan} plan. You can{' '}
            <WarmLink
              href={frontendPaths.appBilling}
              className="goal-limit-link"
            >
              {upgradeLabel}
            </WarmLink>{' '}
            for {upgradeBenefit}.
          </>
        )}
      </AlertDescription>
    </Alert>
  )
}
