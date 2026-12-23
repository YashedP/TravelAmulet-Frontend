'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { apiPaths } from '@/config/paths'
import { avatarVersionQueryOptions } from '@/lib/api/account'
import { buildApiAssetUrl } from '@/lib/api/client'
import { recoverSessionForBrowserLoad } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'

type UserAvatarProps = {
  session: SessionResponse
  className?: string
  src?: string
  cacheKey?: string | number
}

/**
 * Recovery of one avatar URL after its load failed: `recovering` while the
 * session is re-read (and refreshed if needed), then `retrying` for the
 * single retry, or `settled` when no retry is warranted.
 */
type AvatarLoadRecovery = {
  src: string
  status: 'recovering' | 'retrying' | 'settled'
}

export function UserAvatar({
  session,
  className,
  src,
  cacheKey,
}: UserAvatarProps) {
  const queryClient = useQueryClient()
  const userId = session.user?.id
  const avatarVersionQuery = useQuery(avatarVersionQueryOptions(userId))
  const [recovery, setRecovery] = useState<AvatarLoadRecovery>()
  const label = session.profile?.name || session.user?.email || 'User'
  const fallback = userInitials(session)
  const avatarCacheKey = cacheKey ?? avatarVersionQuery.data ?? undefined
  const apiSrc = buildApiAssetUrl(apiPaths.account.avatar, avatarCacheKey)
  const apiSrcRecovery = recovery?.src === apiSrc ? recovery : undefined
  const avatarSrc =
    src ??
    (apiSrcRecovery?.status === 'retrying'
      ? buildApiAssetUrl(
          apiPaths.account.avatar,
          `${avatarCacheKey ?? 'current'}-retry`,
        )
      : apiSrc)

  // The `<img>` cannot refresh an expired access cookie itself. After its
  // first failure for this URL, a signed-in user's session is re-read (which
  // refreshes through the shared coordinator when needed) and the image is
  // requested once more. A second failure, such as a missing avatar, shows
  // the initials.
  function handleLoadingStatusChange(status: string) {
    if (
      status !== 'error' ||
      src !== undefined ||
      apiSrcRecovery ||
      !session.authenticated
    ) {
      return
    }

    const failedSrc = apiSrc
    setRecovery({ src: failedSrc, status: 'recovering' })
    void recoverSessionForBrowserLoad(queryClient).then((retry) => {
      setRecovery((current) =>
        current?.src === failedSrc
          ? { src: failedSrc, status: retry ? 'retrying' : 'settled' }
          : current,
      )
    })
  }

  return (
    <Avatar shape="circle" className={className}>
      <AvatarImage
        src={avatarSrc}
        alt={label}
        onLoadingStatusChange={handleLoadingStatusChange}
      />
      <AvatarFallback>{fallback}</AvatarFallback>
    </Avatar>
  )
}

export function userInitials(session: SessionResponse) {
  const name = session.profile?.name?.trim()

  if (name) {
    const parts = name.split(/\s+/).slice(0, 2)
    return parts
      .map((part) => part[0])
      .join('')
      .toUpperCase()
  }

  const email = session.user?.email?.trim()

  if (email) {
    return email[0].toUpperCase()
  }

  return '?'
}
