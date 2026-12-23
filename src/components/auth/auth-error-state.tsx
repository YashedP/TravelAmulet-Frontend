import { TriangleAlert } from 'lucide-react'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { frontendPaths } from '@/config/paths'
import { authErrorCopyFor } from '@/lib/auth/outcomes'

type AuthErrorStateProps = {
  code?: string
}

export function AuthErrorState({ code }: AuthErrorStateProps) {
  const copy = authErrorCopyFor(code)

  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>{copy?.title ?? 'Authentication failed'}</AlertTitle>
      <AlertDescription>
        <p>
          {copy?.description ??
            'The authentication request could not be completed.'}
        </p>
        <div className="acts">
          <Button asChild variant="outline" size="sm">
            <SessionBoundaryLink href={frontendPaths.auth}>
              Back to sign in
            </SessionBoundaryLink>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
