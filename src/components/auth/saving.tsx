'use client'

import { useSearchParams } from 'next/navigation'
import { createContext, use, type ReactNode } from 'react'

import { answerIdIn, authPath } from '@/lib/auth/routes'

const SavingContext = createContext<string | undefined>(undefined)

/**
 * The answer somebody is signing in to save. Its id stays in the address of
 * every sign-in page, so a reload or another tab still knows it. Only an id is
 * taken from there, never an address, so it cannot lead anybody elsewhere.
 */
export function Saving({ children }: { children: ReactNode }) {
  const id = answerIdIn(useSearchParams().get('save'))
  return <SavingContext value={id}>{children}</SavingContext>
}

export const useSaving = () => use(SavingContext)

/** The name of the pages where signing in starts. */
export function useSignInTitle() {
  return useSaving() ? 'Sign in to save this trip' : 'Welcome'
}

/** Links between the sign-in pages, which keep the answer to save. */
export function useAuthPath() {
  const saving = useSaving()
  return (path: string) => authPath(path, saving)
}
