'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'

import { AppPage, AppPageHeader } from '@/components/app/app-page'
import { TriangleAlert } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { SettingsLoading } from './settings-loading'
import {
  settingsSections,
  settingsTab,
  settingsTabOf,
  settingsTabUrl,
  type SettingsTab,
} from './settings-navigation'
import { signInMethodsQueryOptions } from '@/lib/api/account'
import {
  useBrowserSessionCsrf,
  useRecentAuthStatus,
  useSessionQuery,
} from '@/lib/api/session'
import { isBillingEnabled } from '@/lib/billing/availability'
import type { RecentAuthReturnSurface } from '@/lib/auth/recent-auth-return-intent'

import { APICredentialsCard } from './api-credentials-card'
import { AvatarCard } from './avatar-card'
import { DangerZoneCard } from './danger-zone-card'
import { EmailCard, type ActiveEmailChangeChallenge } from './email-card'
import { ProfileNameCard } from './profile-name-card'
import { RecentAuthDialog } from './recent-auth-dialog'
import { SessionsCard } from './sessions-card'
import { SignInMethodsCard } from './sign-in-methods-card'
import { SettingBlock } from './setting'
import { SettingsNavigation } from './settings-sections'
import { useWarmSection } from './use-warm-section'

export function SettingsView() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const recentAuth = searchParams.get('recent_auth')
  const recentAuthError = searchParams.get('recent_auth_error')
  const sessionQuery = useSessionQuery()
  const session = sessionQuery.data
  const tab = settingsTab(searchParams.get('tab'))
  const userId = session?.user?.id
  const recentAuthStatus = useRecentAuthStatus(session)
  const recentAuthVerified = recentAuthStatus.verified
  const warm = useWarmSection(userId, recentAuthVerified)
  const signInMethodsQuery = useQuery(signInMethodsQueryOptions(userId))
  const refetchSignInMethods = signInMethodsQuery.refetch
  const { csrfTokenValue, hasCsrfToken } = useBrowserSessionCsrf(session)
  const [emailChallenge, setEmailChallenge] =
    useState<ActiveEmailChangeChallenge>()
  const [recentAuthOpen, setRecentAuthOpen] = useState(false)
  const [recentAuthTarget, setRecentAuthTarget] = useState<{
    returnPath: string
    returnSurface: RecentAuthReturnSurface
  }>({ returnPath: '/app/settings', returnSurface: 'profile' })
  const [pendingRecentAuthAction, setPendingRecentAuthAction] = useState<
    (() => void) | undefined
  >()
  const requestRecentAuth = useCallback(
    (retry: () => void) => {
      const query = searchParams.toString()
      setRecentAuthTarget({
        returnSurface:
          tab === 'api-credentials' ? 'api_credentials' : 'security',
        returnPath: query ? `${pathname}?${query}` : pathname,
      })
      setPendingRecentAuthAction(() => retry)
      setRecentAuthOpen(true)
    },
    [pathname, searchParams, tab],
  )

  useEffect(() => {
    if (!recentAuth && !recentAuthError) {
      return
    }

    if (recentAuthError) {
      toast.error(recentAuthErrorMessage(recentAuthError))
    } else if (recentAuth === 'oauth') {
      toast.success('Identity confirmed', {
        description: 'Review and submit your change again.',
      })
    }

    router.replace(cleanRecentAuthParams(pathname, searchParams), {
      scroll: false,
    })
  }, [pathname, recentAuth, recentAuthError, router, searchParams])

  // a link to one setting (#danger) opens the section it is in, then that setting
  const authenticated = sessionQuery.data?.authenticated === true
  useLayoutEffect(() => {
    const id = window.location.hash.slice(1)
    const wanted = authenticated && settingsTabOf(id)
    if (!wanted) return
    if (wanted !== tab) {
      window.history.replaceState(null, '', `${settingsTabUrl(wanted)}#${id}`)
      return
    }
    // what loads above it pushes it down, so it is kept in place until the
    // person does something; a section's first setting is seen from the top
    const first = settingsSections.some(({ ids }) => ids[0] === id)
    const show = () =>
      first
        ? scrollToTop()
        : document.getElementById(id)?.scrollIntoView({ block: 'start' })
    show()
    const content = document.querySelector('.pg-settings .groups')
    if (!content) return
    const observer = new ResizeObserver(show)
    const stop = () => observer.disconnect()
    observer.observe(content)
    const events = ['pointerdown', 'keydown', 'wheel'] as const
    for (const type of events)
      window.addEventListener(type, stop, { once: true, passive: true })
    return () => {
      stop()
      for (const type of events) window.removeEventListener(type, stop)
    }
  }, [authenticated, tab])

  const open = (next: SettingsTab) => {
    // what the address says, not what is drawn: a second press can come before
    // the first one's section is
    const { searchParams: now } = new URL(window.location.href)
    if (next === settingsTab(now.get('tab'))) return
    // a step in the history, so Back returns to the section before it
    window.history.pushState(null, '', settingsTabUrl(next))
    scrollToTop()
  }

  if (sessionQuery.isPending) {
    return <SettingsLoading tab={tab} />
  }

  // A failed background re-read keeps the cached session; only a session
  // that never loaded, or a signed-out one, replaces Settings.
  if (!session?.authenticated) {
    return (
      <AppPage data-surface="settings" width="focused" className="pg-settings">
        <AppPageHeader title="Settings" description={null} />
        <div className="blk bad">
          <EmptyState
            role="alert"
            icon={<TriangleAlert />}
            title="Settings could not load"
            description="Refresh the page and sign in again if the problem continues."
          />
        </div>
      </AppPage>
    )
  }

  const csrfToken = () => csrfTokenValue
  const user = session.user
  const shared = {
    csrfToken,
    hasCsrfToken,
    recentAuthVerified,
    requestRecentAuth,
  }

  return (
    <AppPage data-surface="settings" width="focused" className="pg-settings">
      <AppPageHeader title="Settings" description={null} />
      <div className="set">
        <SettingsNavigation current={tab} onOpen={open} onWarm={warm} />
        <div className="groups" key={tab}>
          <h2 className="sr-only">
            {settingsSections.find((section) => section.tab === tab)?.label}
          </h2>
          {tab === 'account' && (
            <>
              <SettingBlock>
                <ProfileNameCard
                  session={session}
                  csrfToken={csrfToken}
                  hasCsrfToken={hasCsrfToken}
                />
                <AvatarCard
                  session={session}
                  csrfToken={csrfToken}
                  hasCsrfToken={hasCsrfToken}
                />
                <EmailCard
                  {...shared}
                  session={session}
                  challenge={emailChallenge}
                  setChallenge={setEmailChallenge}
                />
              </SettingBlock>
              <SignInMethodsCard {...shared} session={session} />
              <DangerZoneCard
                {...shared}
                billingEnabled={isBillingEnabled(session)}
              />
            </>
          )}
          {tab === 'sessions' && <SessionsCard {...shared} userId={user?.id} />}
          {tab === 'api-credentials' && (
            <APICredentialsCard {...shared} userId={user?.id} />
          )}
        </div>
      </div>

      <RecentAuthDialog
        open={recentAuthOpen}
        session={session}
        signInMethods={signInMethodsQuery.data}
        signInMethodsError={signInMethodsQuery.error}
        signInMethodsLoading={signInMethodsQuery.isPending}
        signInMethodsFetching={signInMethodsQuery.isFetching}
        refetchSignInMethods={() => void refetchSignInMethods()}
        csrfToken={csrfToken}
        hasCsrfToken={hasCsrfToken}
        returnPath={recentAuthTarget.returnPath}
        returnSurface={recentAuthTarget.returnSurface}
        onOpenChange={(open) => {
          setRecentAuthOpen(open)

          if (!open) {
            setPendingRecentAuthAction(undefined)
          }
        }}
        onComplete={() => {
          pendingRecentAuthAction?.()
          setPendingRecentAuthAction(undefined)
        }}
      />
    </AppPage>
  )
}

function scrollToTop() {
  document
    .querySelector('.app-viewport > .app > .main')
    ?.scrollTo({ top: 0, behavior: 'auto' })
}

function cleanRecentAuthParams(
  pathname: string,
  searchParams: { toString: () => string },
) {
  const nextParams = new URLSearchParams(searchParams.toString())
  nextParams.delete('recent_auth')
  nextParams.delete('recent_auth_error')

  const queryString = nextParams.toString()

  return queryString ? `${pathname}?${queryString}` : pathname
}

function recentAuthErrorMessage(code: string) {
  switch (code) {
    case 'email_not_verified':
      return 'Your provider email must be verified before you can continue. Verify it with your provider, then try again.'
    case 'oauth_state_invalid':
      return 'Provider confirmation expired. Start again from this device.'
    case 'oauth_exchange_failed':
      return 'Provider confirmation failed. Try again.'
    case 'oauth_identity_unavailable':
      return 'We could not read the required account information from your provider. Try again.'
    case 'oauth_identity_not_linked':
      return 'That provider account is not connected to this account.'
    case 'oauth_identity_already_linked':
      return 'That provider account is already linked elsewhere.'
    case 'oauth_provider_already_connected':
      return 'That provider is already connected.'
    case 'recent_auth_required':
      return 'Confirm your identity before continuing.'
    case 'oauth_failed':
      return 'Provider confirmation failed. Try again.'
    default:
      return 'Identity confirmation failed. Try again.'
  }
}
