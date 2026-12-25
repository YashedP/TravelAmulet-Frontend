'use client'

import { usePathname } from 'next/navigation'

import {
  useAuthPath,
  useSavingKnown,
  useSignInTitle,
} from '@/components/auth/saving'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { frontendPaths } from '@/config/paths'
import { Shell } from '@/components/travel/shell'

import { LoadingBar } from './loading-bar'

/**
 * The entry panel while the session is checked, drawn in the auth screens' own classes. On /auth it is the
 * email screen with its fixed words, and only the provider buttons, which come with the session, are bars; so
 * nothing moves when the screen arrives. The other entry screens keep auth.html's email-shaped bars.
 */
export function AuthRouteLoading({ label }: { label: string }) {
  const title = useSignInTitle()
  const authPath = useAuthPath()
  const known = useSavingKnown()
  const email = usePathname() === frontendPaths.auth
  return (
    <Shell>
      <div className="pg-auth pg-route-state">
        {email ? (
          <section
            className="entry"
            role="status"
            aria-busy="true"
            aria-label={label}
          >
            <header className="eh">
              <h1>{title}</h1>
            </header>
            <FieldGroup>
              <div className="oauth" aria-hidden="true">
                <LoadingBar className="box" />
                <LoadingBar className="box" />
              </div>
              <p className="or">or</p>
              <FieldGroup>
                <div className="field">
                  <span className="label">Email</span>
                  <span className="input" aria-hidden="true">
                    {/* in pieces, or Cloudflare takes it for somebody's address
                        and puts a link of its own there */}
                    <span className="placeholder">you{'@'}example.com</span>
                  </span>
                </div>
                <span className="btn btn-main" aria-hidden="true">
                  Continue with Email
                </span>
              </FieldGroup>
              <p className="small">
                New here? The code also creates your account.
              </p>
              <Button asChild variant="ghost" className="w-full">
                {known ? (
                  <SessionBoundaryLink
                    href={authPath(frontendPaths.authPassword)}
                  >
                    Sign in with password instead
                  </SessionBoundaryLink>
                ) : (
                  <span aria-hidden="true">Sign in with password instead</span>
                )}
              </Button>
            </FieldGroup>
          </section>
        ) : (
          <section className="entry">
            <div
              className="ld"
              role="status"
              aria-busy="true"
              aria-label={label}
            >
              <header className="eh">
                <LoadingBar className="auth-title" />
                <LoadingBar className="auth-subtitle" />
              </header>
              <LoadingBar className="box" />
              <LoadingBar className="box auth-second" />
              <LoadingBar className="auth-or" />
              <LoadingBar className="box" />
              <LoadingBar className="box" />
            </div>
          </section>
        )}
      </div>
    </Shell>
  )
}
