import { frontendPaths } from '@/config/paths'
import type { SessionResponse } from '@/lib/api/types'
import { travelPaths } from '@/lib/travel/routes'

/** An answer's id. Nothing that could be an address passes. */
export function answerIdIn(value: string | null | undefined) {
  return value && /^[\w-]{1,64}$/.test(value) ? value : undefined
}

/** A sign-in page that still knows which answer is to be saved. */
export function authPath(path: string, saving: string | undefined) {
  return saving ? `${path}?${new URLSearchParams({ save: saving })}` : path
}

/** Where somebody who is signed in goes: back to the answer they came to save. */
const signedInPath = (saving: string | undefined) =>
  saving ? travelPaths.answer(saving) : frontendPaths.appTrips

export function authSuccessPath(session: SessionResponse, saving?: string) {
  if (!session.authenticated) {
    return authPath(frontendPaths.auth, saving)
  }

  if (session.requires_onboarding) {
    return authPath(frontendPaths.authOnboarding, saving)
  }

  return signedInPath(saving)
}

export function authPostSuccessPath(session: SessionResponse, saving?: string) {
  const path = authSuccessPath(session, saving)

  if (session.authenticated && !session.requires_onboarding) {
    recentAuthDestination = { path, at: Date.now() }
  }

  return path
}

// A form that has just signed someone in navigates to the destination above, and the same session update makes the
// page's guest boundary redirect too. The boundary follows the form's destination instead of
// sending the person somewhere else, for a few seconds after the sign-in.
const recentAuthDestinationMs = 10_000
let recentAuthDestination: { path: string; at: number } | null = null

export function peekRecentAuthDestination(now = Date.now()) {
  return recentAuthDestination &&
    now - recentAuthDestination.at < recentAuthDestinationMs
    ? recentAuthDestination.path
    : null
}

export function clearRecentAuthDestination() {
  recentAuthDestination = null
}

// The answer that the sign-in just finished was for. It is saved once, on the
// answer's own page. It lives in memory, and only a sign-in finished in this
// tab sets it: opening an address never writes to an account.
let answerToSave: string | null = null

export function noteAnswerToSave(id: string) {
  answerToSave = id
}

/** Whether this answer is waiting to be saved. */
export function isAnswerToSave(id: string | undefined) {
  return id !== undefined && answerToSave === id
}

export function clearAnswerToSave() {
  answerToSave = null
}
