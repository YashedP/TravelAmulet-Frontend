'use client'

import { useQueryClient } from '@tanstack/react-query'

import {
  accountSessionsQueryOptions,
  apiKeysQueryOptions,
  signInMethodsQueryOptions,
} from '@/lib/api/account'

import { apiCredentialsViewState } from './api-credentials-view-utils'
import type { SettingsTab } from './settings-navigation'

/** Reads ahead what a section of Settings opens with. */
export function useWarmSection(
  userId: string | undefined,
  /** Without it the API refuses to list the keys, and the section asks for it instead. */
  recentAuthVerified: boolean,
) {
  const client = useQueryClient()
  return (tab: SettingsTab) => {
    if (!userId) return
    switch (tab) {
      case 'account':
        void client.prefetchQuery(signInMethodsQueryOptions(userId))
        return
      case 'sessions':
        void client.prefetchQuery(accountSessionsQueryOptions(userId))
        return
      case 'api-credentials': {
        if (!recentAuthVerified) return
        const view = apiCredentialsViewState(new URLSearchParams())
        void client.prefetchQuery(
          apiKeysQueryOptions(userId, {
            availability: view.availability,
            search: view.search,
            sort: view.sort,
            direction: view.direction,
            limit: view.pageSize,
            cursor: view.cursor,
          }),
        )
      }
    }
  }
}
