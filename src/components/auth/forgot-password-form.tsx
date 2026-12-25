'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'

import { AuthFormError } from '@/components/auth/auth-form-error'
import { EmailCodeEntry } from '@/components/auth/email-code-entry'
import { useAuthPath } from '@/components/auth/saving'
import { useAuthSession } from '@/components/auth/use-auth-session'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { frontendPaths } from '@/config/paths'
import {
  startPasswordResetChallenge,
  verifyPasswordResetChallenge,
} from '@/lib/api/auth'
import type { EmailChallengeResponse } from '@/lib/api/types'
import {
  invalidEmailCodeMessage,
  isInvalidEmailCode,
} from '@/lib/auth/email-code'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { authEmailSchema } from '@/lib/forms/schema'

type ForgotPasswordFormValues = z.infer<typeof authEmailSchema>

type ActivePasswordResetChallenge = EmailChallengeResponse & {
  email: string
  failed_attempts: number
  sent_at: number
}

type ForgotPasswordFormProps = {
  onChallengeChange?: (email: string | undefined) => void
}

export function ForgotPasswordForm({
  onChallengeChange,
}: ForgotPasswordFormProps) {
  const router = useRouter()
  const authPath = useAuthPath()
  const { csrfToken, hasCsrfToken, isSessionLoading, sessionErrorMessage } =
    useAuthSession()
  const [challenge, setChallenge] = useState<ActivePasswordResetChallenge>()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(authEmailSchema),
    defaultValues: {
      email: '',
    },
  })

  const startMutation = useMutation({
    mutationFn: (values: ForgotPasswordFormValues) =>
      startPasswordResetChallenge(values, csrfToken),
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
      verifyPasswordResetChallenge(
        challenge?.challenge_id ?? '',
        { code: emailCode },
        csrfToken,
      ),
    onSuccess: () => {
      setCodeError(undefined)
      setFormError(undefined)
      router.push(authPath(frontendPaths.authResetPassword))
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
        inputId="password-reset-email-code"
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
          setChallenge(undefined)
          setCode('')
          setCodeError(undefined)
          setFormError(undefined)
          startMutation.reset()
          verifyMutation.reset()
          onChallengeChange?.(undefined)
        }}
        onVerify={(emailCode) => verifyMutation.mutate(emailCode)}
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
          <FieldLabel htmlFor="forgot-password-email">Email</FieldLabel>
          <Input
            id="forgot-password-email"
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
          status={startMutation.isPending ? 'pending' : 'idle'}
          disabled={startMutation.isPending || !hasCsrfToken}
          className="w-full"
        >
          {isSessionLoading && !hasCsrfToken
            ? 'Preparing...'
            : startMutation.isPending
              ? 'Sending...'
              : 'Send reset code'}
        </Button>

        <div>
          <AuthFormError message={formError ?? sessionErrorMessage} />
        </div>
      </FieldGroup>
    </form>
  )
}
