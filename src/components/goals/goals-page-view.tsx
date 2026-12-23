'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { DownloadIcon, TriangleAlert } from 'lucide-react'
import { useSearchParams } from 'next/navigation'

import { AppPage, AppPageHeader } from '@/components/app/app-page'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Tag } from '@/components/ui/tag'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { WarmLink } from '@/components/warm-link'
import { frontendPaths } from '@/config/paths'
import {
  goalsDashboardQueryOptions,
  goalsListQueryOptions,
} from '@/lib/api/goals'
import { problemMessage } from '@/lib/api/problem'
import { useSessionQuery } from '@/lib/api/session'
import type { GoalSort, SessionResponse } from '@/lib/api/types'
import { isBillingEnabled } from '@/lib/billing/availability'

import { CreateGoalDialog } from './create-goal-dialog'
import { GoalListTable } from './goal-list-table'
import { GoalLimitAlert } from './goal-limit-alert'
import {
  canCreateGoal,
  goalLimitUpgradeActionLabel,
  goalLimitReached,
  normalizeGoalSort,
} from './goal-utils'
import { useWarmGoal } from './use-warm-goal'

const pageSize = 25

export function GoalsPageView() {
  const sort = normalizeGoalSort(useSearchParams().get('sort') ?? undefined)
  const warmGoal = useWarmGoal()
  const sessionQuery = useSessionQuery()
  const userId = sessionQuery.data?.user?.id
  const allGoalsQuery = useQuery(goalsDashboardQueryOptions(userId))
  const goalsQuery = useInfiniteQuery(
    goalsListQueryOptions(userId, { sort, limit: pageSize }),
  )

  const session = sessionQuery.data
  const allGoals = allGoalsQuery.data ?? []
  const visibleGoals =
    goalsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const hasGoals = allGoals.length > 0 || visibleGoals.length > 0
  const canCreate = session ? canCreateGoal(allGoals, session) : false
  const hasGoalLimit = session ? goalLimitReached(allGoals, session) : false
  const billingEnabled = isBillingEnabled(session)

  // The server has nothing to add to an order, so it is not asked; Back
  // returns to the order before.
  function changeSort(value: GoalSort) {
    window.history.pushState(
      null,
      '',
      `${frontendPaths.appGoals}?sort=${value}`,
    )
  }

  return (
    <AppPage width="data" className="pg-list pg-goals">
      <AppPageHeader
        title="Law of 100"
        description="Do something 100 times to master it"
        actions={
          <>
            {session && hasGoals ? <ExportAction session={session} /> : null}
            {session && canCreate ? (
              <CreateGoalDialog />
            ) : session && billingEnabled ? (
              <Button asChild>
                <WarmLink href={frontendPaths.appBilling}>
                  {goalLimitUpgradeActionLabel(session)}
                </WarmLink>
              </Button>
            ) : session ? (
              <Button disabled>{goalLimitUpgradeActionLabel(session)}</Button>
            ) : (
              <Button disabled>Start New Goal</Button>
            )}
          </>
        }
      />

      {session && hasGoalLimit && (
        <GoalLimitAlert goals={allGoals} session={session} />
      )}

      <div className="blk">
        {goalsQuery.isPending || allGoalsQuery.isPending ? (
          <GoalListTable goals={[]} sort={sort} onSort={changeSort} pending />
        ) : (goalsQuery.isError && !goalsQuery.data) ||
          (allGoalsQuery.isError && !allGoalsQuery.data) ||
          (sessionQuery.isError && !sessionQuery.data) ? (
          <div data-error="true" role="alert">
            <EmptyState
              icon={<TriangleAlert />}
              title="Goals could not load"
              description={problemMessage(
                goalsQuery.error ?? allGoalsQuery.error ?? sessionQuery.error,
              )}
            />
          </div>
        ) : visibleGoals.length === 0 ? (
          <EmptyState title="No goals yet!" />
        ) : (
          <>
            <GoalListTable
              goals={visibleGoals}
              sort={sort}
              onSort={changeSort}
              onWarm={warmGoal}
            />
            {goalsQuery.hasNextPage && (
              <div className="foot goal-pagination">
                <Button
                  variant="outline"
                  disabled={goalsQuery.isFetchingNextPage}
                  onClick={() => {
                    void goalsQuery.fetchNextPage()
                  }}
                >
                  {goalsQuery.isFetchingNextPage ? 'Loading...' : 'Load more'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppPage>
  )
}

function ExportAction({ session }: { session: SessionResponse }) {
  if (session.entitlements.can_export) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0}>
            <Button variant="outline" disabled>
              <DownloadIcon data-icon="inline-start" />
              Export Goals
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          Export is available on your plan, but no export endpoint exists yet.
        </TooltipContent>
      </Tooltip>
    )
  }

  if (!isBillingEnabled(session)) {
    return null
  }

  return (
    <Button asChild variant="outline">
      <WarmLink href={frontendPaths.appBilling}>
        <DownloadIcon data-icon="inline-start" />
        Export
        <Tag>Pro</Tag>
      </WarmLink>
    </Button>
  )
}
