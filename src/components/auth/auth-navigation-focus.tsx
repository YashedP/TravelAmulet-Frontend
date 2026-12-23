'use client'

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react'
import { frontendPaths } from '@/config/paths'

const IncomingAuthFocus = createContext<RefObject<string | null> | null>(null)
export const useIncomingAuthFocus = () => useContext(IncomingAuthFocus)

/** Keep focus handoff between auth forms without intercepting their navigation. */
export function AuthNavigationFocus({ children }: { children: ReactNode }) {
  const incoming = useRef<string | null>(null)
  return (
    <IncomingAuthFocus.Provider value={incoming}>
      <div
        className="contents"
        onClickCapture={(event) => {
          const link = (event.target as Element).closest<HTMLAnchorElement>(
            'a[href]',
          )
          if (
            !link ||
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            link.target ||
            link.origin !== location.origin
          )
            return
          const paths: string[] = [
            frontendPaths.auth,
            frontendPaths.authPassword,
            frontendPaths.authForgotPassword,
            frontendPaths.authResetPassword,
          ]
          if (
            paths.includes(link.pathname) &&
            link.pathname !== location.pathname
          )
            incoming.current = link.pathname
        }}
      >
        {children}
      </div>
    </IncomingAuthFocus.Provider>
  )
}
