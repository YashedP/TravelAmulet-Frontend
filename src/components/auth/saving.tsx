'use client'

import { useSearchParams } from 'next/navigation'
import { createContext, use, type ReactNode } from 'react'

import { answerIdIn, authForTrips, authPath } from '@/lib/auth/routes'

const SavingContext = createContext<{
  save?: string
  trips?: boolean
  /** The address has been read. The page's first picture is built without it. */
  known?: boolean
}>({})

/**
 * What somebody is signing in for: an answer to save, or their trips. It stays
 * in the address of every sign-in page, so a reload or another tab still knows
 * it. Only an answer's id or the word "trips" is taken from there, never an
 * address, so it cannot lead anybody elsewhere.
 */
export function Saving({ children }: { children: ReactNode }) {
  const params = useSearchParams()
  return (
    <SavingContext
      value={{
        known: true,
        save: answerIdIn(params.get('save')),
        trips: params.get('for') === 'trips',
      }}
    >
      {children}
    </SavingContext>
  )
}

export const useSaving = () => use(SavingContext).save

/** False before the script is here. A link drawn then would lose the answer. */
export const useSavingKnown = () => Boolean(use(SavingContext).known)

/** The name of the pages where signing in starts. */
export function useSignInTitle() {
  const { save, trips } = use(SavingContext)
  if (save) return 'Sign in to save this trip'
  return trips ? 'Sign in to see your saved trips' : 'Sign in'
}

/** Links between the sign-in pages, which keep what the visitor came for. */
export function useAuthPath() {
  const { save, trips } = use(SavingContext)
  return (path: string) =>
    trips && !save ? authForTrips(path) : authPath(path, save)
}
