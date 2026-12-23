'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type Dispatch, type SetStateAction } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'

import { EmailCodeEntry } from '@/components/auth/email-code-entry'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  accountQueryKeys,
  patchSignInMethodsEmail,
  startAccountEmailChallenge,
  verifyAccountEmailChallenge,
} from '@/lib/api/account'
import { problemFieldErrors } from '@/lib/api/problem'
import { patchSessionUser, patchSessionUserFields } from '@/lib/api/session'
import type { EmailChallengeResponse, SessionResponse } from '@/lib/api/types'
import {
  invalidEmailCodeMessage,
  isInvalidEmailCode,
} from '@/lib/auth/email-code'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { changeEmailSchema } from '@/lib/forms/schema'

import { Setting } from './setting'
import { SettingsFloat } from './settings-float'
import { useFocusBack } from './use-focus-back'
import { isRecentAuthRequired } from './settings-utils'

type ChangeEmailFormValues = z.infer<typeof changeEmailSchema>

/** A code that was sent and still waits to be entered. */
export type ActiveEmailChangeChallenge = EmailChallengeResponse & {
  email: string
  failed_attempts: number
  sent_at: number
}

type EmailCardProps = {
  session: SessionResponse
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  recentAuthVerified: boolean
  requestRecentAuth: (retry: () => void) => void
  /** Kept by Settings, so opening another section does not lose the code. */
  challenge: ActiveEmailChangeChallenge | undefined
  setChallenge: Dispatch<SetStateAction<ActiveEmailChangeChallenge | undefined>>
}

export function EmailCard({
  session,
  csrfToken,
  hasCsrfToken,
  recentAuthVerified,
  requestRecentAuth,
  challenge,
  setChallenge,
}: EmailCardProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [changeRef, focusChange] = useFocusBack()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const form = useForm<ChangeEmailFormValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: {
      email: session.user?.pending_email ?? '',
    },
  })

  const startMutation = useMutation({
    mutationFn: (values: ChangeEmailFormValues) =>
      startAccountEmailChallenge(values, csrfToken),
    onSuccess: (response, values) => {
      setChallenge(activeEmailChangeChallenge(response, values.email))
      setCode('')
      setCodeError(undefined)
      setFormError(undefined)
      patchSessionUserFields(queryClient, {
        pending_email: values.email,
      })
      toast.success('Email code sent', {
        description: `Enter the code sent to ${values.email} in this browser.`,
      })
    },
    onError: (error, values) => {
      if (isRecentAuthRequired(error)) {
        setFormError(undefined)
        requestRecentAuth(() => startMutation.mutate(values))
        return
      }

      if (!challenge) {
        const hasFieldErrors = applyProblemFieldErrors(error, form.setError)

        if (hasFieldErrors) {
          setFormError(undefined)
          return
        }
      }

      setFormError(formActionErrorMessage(error))
    },
  })

  const verifyMutation = useMutation({
    mutationFn: (emailCode: string) =>
      verifyAccountEmailChallenge(
        challenge?.challenge_id ?? '',
        { code: emailCode },
        csrfToken,
      ),
    onSuccess: (user) => {
      patchSessionUser(queryClient, user)
      if (user.id) {
        patchSignInMethodsEmail(queryClient, user.id, user.email)
        void queryClient.invalidateQueries({
          queryKey: accountQueryKeys.signInMethods(user.id),
        })
      }
      setOpen(false)
      form.reset({ email: '' })
      setChallenge(undefined)
      setCode('')
      setCodeError(undefined)
      setFormError(undefined)
      toast.success('Email address updated', {
        description:
          'Future email codes will be sent to your new account email.',
      })
    },
    onError: (error) => {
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
      setFormError(
        problemFieldErrors(error)?.email ?? formActionErrorMessage(error),
      )
    },
  })

  const pendingEmail = session.user?.pending_email
  const openForm = () => {
    // a code already sent can be entered without confirming again
    if (challenge || recentAuthVerified) setOpen(true)
    else requestRecentAuth(() => setOpen(true))
  }

  return (
    <>
      <Setting
        id="email"
        title="Email"
        description={
          pendingEmail
            ? `${session.user?.email}, until you confirm ${pendingEmail}`
            : session.user?.email
        }
      >
        <Button
          ref={changeRef}
          type="button"
          variant="secondary"
          size="sm"
          aria-haspopup="dialog"
          aria-label={pendingEmail ? 'Confirm email' : 'Change email'}
          onClick={openForm}
        >
          {pendingEmail ? 'Confirm' : 'Change'}
        </Button>
      </Setting>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!startMutation.isPending && !verifyMutation.isPending)
            setOpen(next)
        }}
      >
        <DialogContent onCloseAutoFocus={focusChange}>
          <SettingsFloat>
            <DialogHeader>
              <DialogTitle>Change email</DialogTitle>
              <DialogDescription>
                {challenge
                  ? `Enter the eight-character code sent to ${challenge.email}.`
                  : pendingEmail
                    ? `Send a new code to ${pendingEmail} to resume the change in this browser.`
                    : 'Future email codes will be sent to your new account email.'}
              </DialogDescription>
            </DialogHeader>
            {challenge ? (
              <div className="ra">
                <EmailCodeEntry
                  variant="dialog"
                  code={code}
                  codeError={codeError}
                  expiresAt={challenge.expires_at}
                  failedAttempts={challenge.failed_attempts}
                  formError={formError}
                  hasCsrfToken={hasCsrfToken}
                  inputId="email-change-code"
                  isSending={startMutation.isPending}
                  isVerifying={verifyMutation.isPending}
                  sentAt={challenge.sent_at}
                  onCodeChange={(value) => {
                    setCode(value)
                    setCodeError(undefined)
                  }}
                  onResend={() => {
                    if (hasCsrfToken && !startMutation.isPending) {
                      startMutation.mutate({ email: challenge.email })
                    }
                  }}
                  onSecondaryAction={() => {
                    form.reset({ email: challenge.email })
                    setChallenge(undefined)
                    setCode('')
                    setCodeError(undefined)
                    setFormError(undefined)
                    startMutation.reset()
                    verifyMutation.reset()
                  }}
                  onVerify={(emailCode) => verifyMutation.mutate(emailCode)}
                />
              </div>
            ) : (
              <form
                onSubmit={form.handleSubmit((values) => {
                  if (hasCsrfToken && !startMutation.isPending) {
                    startMutation.mutate(values)
                  }
                })}
                noValidate
              >
                <FieldGroup>
                  <Field data-invalid={Boolean(form.formState.errors.email)}>
                    <FieldLabel htmlFor="settings-email">New email</FieldLabel>
                    <Input
                      id="settings-email"
                      type="email"
                      placeholder="your@email.com"
                      autoComplete="email"
                      aria-invalid={Boolean(form.formState.errors.email)}
                      {...form.register('email')}
                    />
                    <FieldError errors={[form.formState.errors.email]} />
                  </Field>

                  <FieldError>{formError}</FieldError>

                  <div className="actions">
                    <DialogClose asChild>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={startMutation.isPending}
                      >
                        Cancel
                      </Button>
                    </DialogClose>
                    <Button
                      type="submit"
                      disabled={!hasCsrfToken || startMutation.isPending}
                    >
                      {startMutation.isPending
                        ? 'Sending...'
                        : 'Send email code'}
                    </Button>
                  </div>
                </FieldGroup>
              </form>
            )}
          </SettingsFloat>
        </DialogContent>
      </Dialog>
    </>
  )
}

function activeEmailChangeChallenge(
  response: EmailChallengeResponse,
  email: string,
): ActiveEmailChangeChallenge {
  return {
    ...response,
    email,
    failed_attempts: 0,
    sent_at: Date.now(),
  }
}
