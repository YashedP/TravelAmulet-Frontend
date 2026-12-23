'use client'

import { useQueryClient } from '@tanstack/react-query'

import { goalDetailQueryOptions } from '@/lib/api/goals'
import { useSessionQuery } from '@/lib/api/session'

/** Reads ahead what a goal's page opens with, for a row the mouse rests on. */
export function useWarmGoal() {
  const queryClient = useQueryClient()
  const userId = useSessionQuery().data?.user?.id
  return (id: string) => {
    if (userId)
      void queryClient.prefetchQuery(goalDetailQueryOptions(userId, id))
  }
}
