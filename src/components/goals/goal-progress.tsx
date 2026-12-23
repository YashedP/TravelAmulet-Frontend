'use client'

import type { Goal } from '@/lib/api/types'

import {
  goalProgressPercent,
  goalProgressValue,
  goalTotalSteps,
} from './goal-utils'

export function GoalProgress({ goal }: { goal: Goal }) {
  const value = goalProgressValue(goal)

  return (
    <div className="goal-progress">
      <div className="goal-progress-value">
        <div
          className="goal-progress-track"
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={goalTotalSteps}
          aria-valuenow={value}
          ref={(node) => {
            node?.style.setProperty(
              '--goal-progress-value',
              String(goalProgressPercent(goal) / 100),
            )
          }}
        >
          <span />
        </div>
        <span className="goal-progress-count small">
          {value}/{goalTotalSteps}
        </span>
      </div>
    </div>
  )
}
