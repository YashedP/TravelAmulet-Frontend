'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'

import { useAuthFeedback } from '@/components/auth/use-auth-feedback'
import { AuthFormError } from '@/components/auth/auth-form-error'
import { EmailCodeEntry } from '@/components/auth/email-code-entry'
import { useSaving } from '@/components/auth/saving'
import { useAuthSession } from '@/components/auth/use-auth-session'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { startEmailChallenge, verifyEmailChallenge } from '@/lib/api/auth'
import { setSession } from '@/lib/api/session'
import type { EmailChallengeResponse } from '@/lib/api/types'
import {
  invalidEmailCodeMessage,
  isInvalidEmailCode,
} from '@/lib/auth/email-code'
import { authPostSuccessPath } from '@/lib/auth/routes'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { authEmailSchema } from '@/lib/forms/schema'

type EmailFormValues = z.infer<typeof authEmailSchema>

type ActiveEmailChallenge = EmailChallengeResponse & {
  email: string
  failed_attempts: number
  sent_at: number
}

type EmailCodeAuthFormProps = {
  onChallengeChange?: (email: string | undefined) => void
}

export function EmailCodeAuthForm({
  onChallengeChange,
}: EmailCodeAuthFormProps) {
  const router = useRouter()
  const saving = useSaving()
  const feedback = useAuthFeedback()
  const queryClient = useQueryClient()
  const { csrfToken, hasCsrfToken, isSessionLoading, sessionErrorMessage } =
    useAuthSession()
  const [challenge, setChallenge] = useState<ActiveEmailChallenge>()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const form = useForm<EmailFormValues>({
    resolver: zodResolver(authEmailSchema),
    defaultValues: { email: '' },
  })

  const startMutation = useMutation({
    mutationFn: (values: EmailFormValues) =>
      startEmailChallenge(values, csrfToken),
    onSuccess: (response, values) => {
      setChallenge({
        ...response,
        email: values.email,
        failed_attempts: 0,
        sent_at: Date.now(),
      })
      setCode('')
      setCodeError(undefined)
      setFormError(undefined)
      onChallengeChange?.(values.email)
    },
    onError: (error) => {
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
      verifyEmailChallenge(
        challenge?.challenge_id ?? '',
        { code: emailCode },
        csrfToken,
      ),
    onSuccess: async (session) => {
      // the session is signed in whether or not the success display finishes (leaving the page cuts it short)
      const shown = await feedback.complete()
      setSession(queryClient, session)
      if (!shown) return
      setCodeError(undefined)
      setFormError(undefined)
      router.replace(authPostSuccessPath(session, saving))
    },
    onError: (error) => {
      feedback.refuse()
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

  if (challenge) {
    return (
      <EmailCodeEntry
        code={code}
        codeError={codeError}
        expiresAt={challenge.expires_at}
        failedAttempts={challenge.failed_attempts}
        formError={formError ?? sessionErrorMessage}
        hasCsrfToken={hasCsrfToken}
        inputId="sign-in-email-code"
        isSending={startMutation.isPending}
        isVerifying={verifyMutation.isPending}
        resultStatus={feedback.status}
        sentAt={challenge.sent_at}
        onCodeChange={(value) => {
          setCode(value)
          setCodeError(undefined)
        }}
        onResend={() => {
          if (hasCsrfToken && !startMutation.isPending) {
            feedback.reset()
            startMutation.mutate({ email: challenge.email })
          }
        }}
        onSecondaryAction={() => {
          feedback.reset()
          setChallenge(undefined)
          setCode('')
          setCodeError(undefined)
          setFormError(undefined)
          startMutation.reset()
          verifyMutation.reset()
          onChallengeChange?.(undefined)
        }}
        onVerify={(emailCode) => {
          feedback.reset()
          verifyMutation.mutate(emailCode)
        }}
      />
    )
  }

  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        if (hasCsrfToken) {
          startMutation.mutate(values)
        }
      })}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.email)}>
          <FieldLabel htmlFor="auth-email">Email</FieldLabel>
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(form.formState.errors.email)}
            {...form.register('email')}
          />
          <FieldError errors={[form.formState.errors.email]} />
        </Field>

        <Button
          type="submit"
          disabled={startMutation.isPending || !hasCsrfToken}
          className="w-full"
          status={startMutation.isPending ? 'pending' : 'idle'}
        >
          {isSessionLoading && !hasCsrfToken
            ? 'Preparing...'
            : startMutation.isPending
              ? 'Sending...'
              : 'Continue with Email'}
        </Button>

        <AuthFormError message={formError ?? sessionErrorMessage} />
      </FieldGroup>
    </form>
  )
}
