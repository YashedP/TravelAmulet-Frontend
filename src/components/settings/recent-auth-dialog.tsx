'use client'
import { SettingsFloat } from './settings-float'
import { Mail, KeyRound, Link, RotateCw, TriangleAlert } from 'lucide-react'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'

import { EmailCodeEntry } from '@/components/auth/email-code-entry'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  confirmRecentAuthWithPassword,
  startRecentAuthOAuth,
  startRecentEmailChallenge,
  verifyRecentEmailChallenge,
} from '@/lib/api/auth'
import { buildApiBrowserUrl } from '@/lib/api/client'
import { getSession, setSession } from '@/lib/api/session'
import type {
  EmailChallengeResponse,
  OAuthIdentity,
  OAuthProvider,
  SessionResponse,
  SignInMethodsResponse,
} from '@/lib/api/types'
import {
  invalidEmailCodeMessage,
  isInvalidEmailCode,
} from '@/lib/auth/email-code'
import {
  type RecentAuthReturnSurface,
  writeRecentAuthReturnIntent,
} from '@/lib/auth/recent-auth-return-intent'
import { formActionErrorMessage } from '@/lib/forms/problem'
import { recentAuthPasswordSchema } from '@/lib/forms/schema'

type RecentAuthPasswordFormValues = z.infer<typeof recentAuthPasswordSchema>
type RecentAuthMode = 'methods' | 'password' | 'email_code'

type ActiveEmailChallenge = EmailChallengeResponse & {
  failed_attempts: number
  sent_at: number
}

type DialogRequest = {
  generation: number
  signal: AbortSignal
}

type RecentAuthDialogProps = {
  open: boolean
  session: SessionResponse
  signInMethods: SignInMethodsResponse | undefined
  signInMethodsError: unknown
  signInMethodsLoading: boolean
  signInMethodsFetching: boolean
  refetchSignInMethods: () => void
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  returnPath: string
  returnSurface: RecentAuthReturnSurface
  onOpenChange: (open: boolean) => void
  onComplete: () => void
}

export function RecentAuthDialog({
  open,
  session,
  signInMethods,
  signInMethodsError,
  signInMethodsLoading,
  signInMethodsFetching,
  refetchSignInMethods,
  csrfToken,
  hasCsrfToken,
  returnPath,
  returnSurface,
  onOpenChange,
  onComplete,
}: RecentAuthDialogProps) {
  const queryClient = useQueryClient()
  const email = session.user?.email ?? ''
  const userId = session.user?.id
  const [mode, setMode] = useState<RecentAuthMode>('methods')
  const [formError, setFormError] = useState<string>()
  const [codeError, setCodeError] = useState<string>()
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState<ActiveEmailChallenge>()
  const [oauthPendingProvider, setOAuthPendingProvider] =
    useState<OAuthProvider>()
  const requestGenerationRef = useRef(0)
  const requestControllerRef = useRef<AbortController | undefined>(undefined)
  const form = useForm<RecentAuthPasswordFormValues>({
    resolver: zodResolver(recentAuthPasswordSchema),
    defaultValues: { password: '' },
  })

  const connectedOAuthProviders = useMemo(() => {
    return (signInMethods?.oauth_identities ?? []).filter((identity) =>
      oauthProviderEnabled(identity.provider, session),
    )
  }, [session, signInMethods?.oauth_identities])

  const emailCodeEmail = signInMethods?.email_code.email || email
  const emailCodeAvailable = Boolean(emailCodeEmail)
  const passwordAvailable = Boolean(signInMethods?.password.enabled && email)
  const onlyPasswordAvailable =
    passwordAvailable &&
    !emailCodeAvailable &&
    connectedOAuthProviders.length === 0
  const effectiveMode = onlyPasswordAvailable
    ? 'password'
    : mode === 'password' && !passwordAvailable
      ? 'methods'
      : mode === 'email_code' && !emailCodeAvailable
        ? 'methods'
        : mode
  const emailCodeChallengeActive =
    effectiveMode === 'email_code' && Boolean(challenge)

  const discardDialogRequests = useCallback(() => {
    requestGenerationRef.current += 1
    requestControllerRef.current?.abort()
    requestControllerRef.current = undefined
  }, [])

  useEffect(() => {
    return discardDialogRequests
  }, [discardDialogRequests])

  const passwordMutation = useMutation({
    mutationFn: async ({
      values,
      request,
    }: {
      values: RecentAuthPasswordFormValues
      request: DialogRequest
    }) => {
      await confirmRecentAuthWithPassword(
        { password: values.password },
        csrfToken,
        { signal: request.signal },
      )
      return getSession({ signal: request.signal })
    },
    onSuccess: (nextSession, { request }) => {
      if (isCurrentDialogRequest(request)) {
        completeWithSession(nextSession)
      }
    },
    onError: (error, { request }) => {
      if (isCurrentDialogRequest(request)) {
        setFormError(formActionErrorMessage(error))
      }
    },
  })

  const emailChallengeMutation = useMutation({
    mutationFn: (request: DialogRequest) =>
      startRecentEmailChallenge(csrfToken, { signal: request.signal }),
    onSuccess: (response, request) => {
      if (!isCurrentDialogRequest(request)) {
        return
      }

      setChallenge({
        ...response,
        failed_attempts: 0,
        sent_at: Date.now(),
      })
      setCode('')
      setCodeError(undefined)
      setFormError(undefined)
      setMode('email_code')
    },
    onError: (error, request) => {
      if (isCurrentDialogRequest(request)) {
        setFormError(formActionErrorMessage(error))
      }
    },
  })

  const verifyEmailMutation = useMutation({
    mutationFn: async ({
      challengeId,
      emailCode,
      request,
    }: {
      challengeId: string
      emailCode: string
      request: DialogRequest
    }) => {
      await verifyRecentEmailChallenge(
        challengeId,
        { code: emailCode },
        csrfToken,
        { signal: request.signal },
      )
      return getSession({ signal: request.signal })
    },
    onSuccess: (nextSession, { request }) => {
      if (isCurrentDialogRequest(request)) {
        completeWithSession(nextSession)
      }
    },
    onError: (error, { request }) => {
      if (!isCurrentDialogRequest(request)) {
        return
      }

      setCode('')

      if (isInvalidEmailCode(error)) {
        setChallenge((current) =>
          current
            ? { ...current, failed_attempts: current.failed_attempts + 1 }
            : current,
        )
        setCodeError(invalidEmailCodeMessage)
        setFormError(undefined)
        return
      }

      setCodeError(undefined)
      setFormError(formActionErrorMessage(error))
    },
  })

  const oauthMutation = useMutation({
    mutationFn: ({
      provider,
      request,
    }: {
      provider: OAuthProvider
      request: DialogRequest
    }) => startRecentAuthOAuth(provider, csrfToken, { signal: request.signal }),
    onSuccess: (response, { provider, request }) => {
      if (!userId || !isCurrentDialogRequest(request)) {
        return
      }

      writeRecentAuthReturnIntent({
        userId,
        provider,
        returnPath,
        surface: returnSurface,
      })
      window.location.assign(buildApiBrowserUrl(response.authorization_url))
    },
    onError: (error, { request }) => {
      if (!isCurrentDialogRequest(request)) {
        return
      }

      setOAuthPendingProvider(undefined)
      setFormError(formActionErrorMessage(error))
    },
  })

  function completeWithSession(nextSession: SessionResponse) {
    setSession(queryClient, nextSession)
    completeRecentAuth()
  }

  function completeRecentAuth() {
    resetDialogState()
    onComplete()
    onOpenChange(false)
  }

  function resetDialogState() {
    discardDialogRequests()
    setMode('methods')
    setFormError(undefined)
    setCodeError(undefined)
    setCode('')
    setChallenge(undefined)
    setOAuthPendingProvider(undefined)
    form.reset()
    passwordMutation.reset()
    emailChallengeMutation.reset()
    verifyEmailMutation.reset()
    oauthMutation.reset()
  }

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen)

    if (!nextOpen) {
      resetDialogState()
    }
  }

  function startEmailCode() {
    if (!userId || !hasCsrfToken || emailChallengeMutation.isPending) {
      return
    }

    setFormError(undefined)
    setCodeError(undefined)
    emailChallengeMutation.mutate(createDialogRequest())
  }

  function startOAuth(provider: OAuthProvider) {
    if (!userId || !hasCsrfToken || oauthMutation.isPending) {
      return
    }

    setFormError(undefined)
    setOAuthPendingProvider(provider)
    oauthMutation.mutate({
      provider,
      request: createDialogRequest(),
    })
  }

  function createDialogRequest(): DialogRequest {
    let controller = requestControllerRef.current

    if (!controller || controller.signal.aborted) {
      controller = new AbortController()
      requestControllerRef.current = controller
    }

    return {
      generation: requestGenerationRef.current,
      signal: controller.signal,
    }
  }

  function isCurrentDialogRequest(request: DialogRequest) {
    return (
      request.generation === requestGenerationRef.current &&
      !request.signal.aborted
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton>
        <SettingsFloat>
          <DialogHeader>
            <DialogTitle>
              {emailCodeChallengeActive
                ? 'Enter your code'
                : 'Confirm it is you'}
            </DialogTitle>
            <DialogDescription>
              {emailCodeChallengeActive
                ? `We sent an eight-character code to ${emailCodeEmail}.`
                : `Sensitive account changes require a recent sign-in for ${
                    email || 'your account'
                  }.`}
            </DialogDescription>
          </DialogHeader>

          {signInMethodsLoading ? (
            <RecentAuthSkeleton />
          ) : signInMethodsError || !signInMethods ? (
            <RecentAuthLoadError
              error={signInMethodsError}
              isFetching={signInMethodsFetching}
              onRetry={refetchSignInMethods}
            />
          ) : emailCodeChallengeActive && challenge ? (
            <EmailCodeEntry
              code={code}
              codeError={codeError}
              expiresAt={challenge.expires_at}
              failedAttempts={challenge.failed_attempts}
              formError={formError}
              hasCsrfToken={hasCsrfToken}
              inputId="recent-auth-email-code"
              isSending={emailChallengeMutation.isPending}
              variant="dialog"
              isVerifying={verifyEmailMutation.isPending}
              sentAt={challenge.sent_at}
              onCodeChange={(value) => {
                setCode(value)
                setCodeError(undefined)
              }}
              onResend={startEmailCode}
              onSecondaryAction={() => {
                setMode('methods')
                setCode('')
                setCodeError(undefined)
                setFormError(undefined)
                setChallenge(undefined)
              }}
              onVerify={(emailCode) =>
                verifyEmailMutation.mutate({
                  challengeId: challenge.challenge_id,
                  emailCode,
                  request: createDialogRequest(),
                })
              }
            />
          ) : effectiveMode === 'password' || onlyPasswordAvailable ? (
            <PasswordRecentAuthForm
              form={form}
              formError={formError}
              pending={passwordMutation.isPending}
              hasCsrfToken={hasCsrfToken}
              showMethodBack={!onlyPasswordAvailable}
              onUseAnotherMethod={() => setMode('methods')}
              onSubmit={(values) =>
                passwordMutation.mutate({
                  values,
                  request: createDialogRequest(),
                })
              }
            />
          ) : (
            <RecentAuthMethods
              emailCodeAvailable={emailCodeAvailable}
              emailCodePending={emailChallengeMutation.isPending}
              connectedOAuthProviders={connectedOAuthProviders}
              passwordAvailable={passwordAvailable}
              formError={formError}
              hasCsrfToken={hasCsrfToken}
              oauthPendingProvider={oauthPendingProvider}
              onEmailCode={startEmailCode}
              onOAuth={startOAuth}
              onPassword={() => setMode('password')}
            />
          )}
        </SettingsFloat>
      </DialogContent>
    </Dialog>
  )
}

function RecentAuthMethods({
  emailCodeAvailable,
  emailCodePending,
  connectedOAuthProviders,
  passwordAvailable,
  formError,
  hasCsrfToken,
  oauthPendingProvider,
  onEmailCode,
  onOAuth,
  onPassword,
}: {
  emailCodeAvailable: boolean
  emailCodePending: boolean
  connectedOAuthProviders: OAuthIdentity[]
  passwordAvailable: boolean
  formError: string | undefined
  hasCsrfToken: boolean
  oauthPendingProvider: OAuthProvider | undefined
  onEmailCode: () => void
  onOAuth: (provider: OAuthProvider) => void
  onPassword: () => void
}) {
  return (
    <div className="ra">
      {emailCodeAvailable && (
        <Button
          type="button"
          disabled={!hasCsrfToken || emailCodePending}
          onClick={onEmailCode}
        >
          <Mail aria-hidden="true" />
          {emailCodePending ? 'Sending...' : 'Continue with Email'}
        </Button>
      )}

      {connectedOAuthProviders.map((identity) => {
        const Icon = Link

        return (
          <Button
            key={identity.provider}
            type="button"
            variant="outline"
            disabled={!hasCsrfToken || Boolean(oauthPendingProvider)}
            onClick={() => onOAuth(identity.provider)}
          >
            <Icon aria-hidden="true" />
            {oauthPendingProvider === identity.provider
              ? 'Redirecting...'
              : `Continue with ${providerLabel(identity.provider)}`}
          </Button>
        )
      })}

      {passwordAvailable && (
        <>
          <div className="or">or</div>
          <Button type="button" variant="ghost" onClick={onPassword}>
            Use password instead
          </Button>
        </>
      )}

      {!emailCodeAvailable &&
        connectedOAuthProviders.length === 0 &&
        !passwordAvailable && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>No sign-in method available</AlertTitle>
            <AlertDescription>
              Add a sign-in method before making sensitive account changes.
            </AlertDescription>
          </Alert>
        )}

      <FieldError>{formError}</FieldError>
    </div>
  )
}

function PasswordRecentAuthForm({
  form,
  formError,
  pending,
  hasCsrfToken,
  showMethodBack,
  onUseAnotherMethod,
  onSubmit,
}: {
  form: ReturnType<typeof useForm<RecentAuthPasswordFormValues>>
  formError: string | undefined
  pending: boolean
  hasCsrfToken: boolean
  showMethodBack: boolean
  onUseAnotherMethod: () => void
  onSubmit: (values: RecentAuthPasswordFormValues) => void
}) {
  // As in the mock, choosing the password puts the cursor in it.
  const { setFocus } = form
  useEffect(() => {
    setFocus('password')
  }, [setFocus])

  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        if (hasCsrfToken) {
          onSubmit(values)
        }
      })}
      noValidate
    >
      <div className="ra">
        <Field data-invalid={Boolean(form.formState.errors.password)}>
          <FieldLabel htmlFor="recent-auth-password">Password</FieldLabel>
          <Input
            id="recent-auth-password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(form.formState.errors.password)}
            {...form.register('password')}
          />
          <FieldError errors={[form.formState.errors.password]} />
        </Field>

        <FieldError>{formError}</FieldError>

        <div className="foot">
          {showMethodBack ? (
            <Button type="button" variant="ghost" onClick={onUseAnotherMethod}>
              Use another method
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={!hasCsrfToken || pending}>
            <KeyRound aria-hidden="true" />
            {pending ? 'Confirming...' : 'Confirm'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function RecentAuthLoadError({
  error,
  isFetching,
  onRetry,
}: {
  error: unknown
  isFetching: boolean
  onRetry: () => void
}) {
  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>Sign-in methods could not load</AlertTitle>
      <AlertDescription>{formActionErrorMessage(error)}</AlertDescription>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isFetching}
        onClick={onRetry}
      >
        <RotateCw aria-hidden="true" />
        {isFetching ? 'Trying...' : 'Try again'}
      </Button>
    </Alert>
  )
}

function RecentAuthSkeleton() {
  return (
    <div className="ra" aria-label="Loading sign-in methods">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  )
}

function oauthProviderEnabled(
  provider: OAuthProvider,
  session: SessionResponse,
) {
  if (provider === 'google') {
    return session.public_config.google_oauth_enabled
  }

  return session.public_config.github_oauth_enabled
}

function providerLabel(provider: OAuthProvider) {
  const labels: Record<OAuthProvider, string> = {
    github: 'GitHub',
    google: 'Google',
  }

  return labels[provider]
}
