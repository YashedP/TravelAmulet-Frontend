'use client'

import { useQuery } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'

import { AppPage, AppPageHeader } from '@/components/app/app-page'
import { WarmLink } from '@/components/warm-link'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import { goalsDashboardQueryOptions } from '@/lib/api/goals'
import { problemMessage } from '@/lib/api/problem'
import { useSessionQuery } from '@/lib/api/session'

import { GoalCard } from './goal-card'
import { activeGoalCount, completedGoalCount } from './goal-utils'
import { useWarmGoal } from './use-warm-goal'

export function DashboardView() {
  const sessionQuery = useSessionQuery()
  const warmGoal = useWarmGoal()
  const userId = sessionQuery.data?.user?.id
  const goalsQuery = useQuery(goalsDashboardQueryOptions(userId))

  const goals = goalsQuery.data ?? []
  const recentGoals = goals.slice(0, 3)
  const pending = goalsQuery.isPending || sessionQuery.isPending
  // Background refetch failures keep usable cached data on screen.
  const loadError =
    (goalsQuery.isError && !goalsQuery.data) ||
    (sessionQuery.isError && !sessionQuery.data)

  return (
    <AppPage width="data" className="pg-dashboard pg-goals-dashboard">
      <AppPageHeader
        title="Dashboard"
        description="Welcome to your dashboard"
      />

      {!pending && loadError ? (
        <div className="blk" data-error="true" role="alert">
          <EmptyState
            icon={<TriangleAlert />}
            title="Dashboard could not load"
            description={problemMessage(goalsQuery.error ?? sessionQuery.error)}
          />
        </div>
      ) : (
        <div className="grid2">
          <div className="col">
            <section className="sec">
              <div className="sec-head">
                <span>
                  <h2 className="label">Recent Goals</h2>
                </span>
                <Button asChild variant="ghost" size="sm">
                  <WarmLink href={frontendPaths.appGoals}>View All</WarmLink>
                </Button>
              </div>
              <div className="blk">
                {pending ? (
                  <DashboardGoalsSkeleton />
                ) : recentGoals.length === 0 ? (
                  <EmptyState title="No goals yet">
                    <Button asChild>
                      <WarmLink href={frontendPaths.appGoals}>
                        Start Your First Goal
                      </WarmLink>
                    </Button>
                  </EmptyState>
                ) : (
                  <div className="goal-rows">
                    {recentGoals.map((goal) => (
                      <GoalCard key={goal.id} goal={goal} onWarm={warmGoal} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
          <div className="col rail goal-totals">
            <GoalTotal
              title="Total Goals"
              value={pending ? undefined : goals.length}
              description="All goals"
            />
            <GoalTotal
              title="Active"
              value={pending ? undefined : activeGoalCount(goals)}
              description="In progress"
            />
            <GoalTotal
              title="Completed"
              value={pending ? undefined : completedGoalCount(goals)}
              description="100/100 done"
            />
          </div>
        </div>
      )}
    </AppPage>
  )
}

function GoalTotal({
  title,
  value,
  description,
}: {
  title: string
  value?: number
  description: string
}) {
  return (
    <section className="sec">
      <div className="sec-head">
        <span>
          <h2 className="label">{title}</h2>
        </span>
      </div>
      <div className="blk goal-total">
        <span className="small">{description}</span>
        {value === undefined ? (
          <span className="goal-total-skeleton">
            <Skeleton />
          </span>
        ) : (
          <span className="display">{value}</span>
        )}
      </div>
    </section>
  )
}

function DashboardGoalsSkeleton() {
  return (
    <div className="goal-rows" aria-busy="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div className="goal-row" key={index}>
          <span className="goal-name-skeleton">
            <Skeleton />
          </span>
          <span />
          <span className="goal-progress-skeleton">
            <Skeleton />
          </span>
        </div>
      ))}
    </div>
  )
}
