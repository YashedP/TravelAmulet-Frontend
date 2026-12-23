'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'

import { LoadingBar } from './loading-bar'
import { BrandMark } from '@/components/brand-mark'

/**
 * The entry panel while the session is checked, drawn in the auth screens' own classes. On /auth it is the
 * email screen with its fixed words, and only the provider buttons, which come with the session, are bars; so
 * nothing moves when the screen arrives. The other entry screens keep auth.html's email-shaped bars.
 */
export function AuthRouteLoading({ label }: { label: string }) {
  const email = usePathname() === frontendPaths.auth
  return (
    <div className="pg-auth pg-route-state">
      <header className="top">
        <Button asChild variant="ghost" size="sm">
          <Link href={frontendPaths.docs} prefetch={false}>
            Documentation
          </Link>
        </Button>
      </header>
      <main className="stage">
        <Link className="mark" href={frontendPaths.home} prefetch={false}>
          <BrandMark aria-hidden="true" />
          {siteConfig.name}
        </Link>
        {email ? (
          <section
            className="entry"
            role="status"
            aria-busy="true"
            aria-label={label}
          >
            <header className="eh">
              <h1>Welcome</h1>
              <p className="small">Sign in or create your account</p>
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
                    <span className="placeholder">you@example.com</span>
                  </span>
                </div>
                <span className="btn btn-main" aria-hidden="true">
                  Continue with Email
                </span>
              </FieldGroup>
              <p className="small">
                New accounts are created automatically when you continue with a
                provider.
              </p>
              <Button asChild variant="ghost" className="w-full">
                <SessionBoundaryLink href={frontendPaths.authPassword}>
                  Sign in with password instead
                </SessionBoundaryLink>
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
      </main>
    </div>
  )
}
