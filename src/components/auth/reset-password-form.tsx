'use client'
import { TriangleAlert } from 'lucide-react'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'

import { AuthFormError } from '@/components/auth/auth-form-error'
import { useAuthPath, useSaving } from '@/components/auth/saving'
import { useAuthSession } from '@/components/auth/use-auth-session'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { frontendPaths } from '@/config/paths'
import { resetPassword } from '@/lib/api/auth'
import { isApiProblemError } from '@/lib/api/problem'
import { setSession } from '@/lib/api/session'
import { authPostSuccessPath } from '@/lib/auth/routes'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { resetPasswordSchema } from '@/lib/forms/schema'

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export function ResetPasswordForm() {
  const router = useRouter()
  const saving = useSaving()
  const authPath = useAuthPath()
  const queryClient = useQueryClient()
  const { csrfToken, hasCsrfToken, isSessionLoading, sessionErrorMessage } =
    useAuthSession()
  const [formError, setFormError] = useState<string>()
  const [isExpired, setIsExpired] = useState(false)
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      new_password: '',
      confirm_password: '',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: ResetPasswordFormValues) =>
      resetPassword(values, csrfToken),
    onSuccess: (session) => {
      setFormError(undefined)
      setSession(queryClient, session)
      router.replace(authPostSuccessPath(session, saving))
    },
    onError: (error) => {
      if (isApiProblemError(error) && error.status === 401) {
        setIsExpired(true)
        setFormError(undefined)
        return
      }

      const hasFieldErrors = applyProblemFieldErrors(error, form.setError)

      if (hasFieldErrors) {
        setFormError(undefined)
        return
      }

      setFormError(formActionErrorMessage(error))
    },
  })

  if (isExpired) {
    return (
      <Alert variant="destructive">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>Password reset expired</AlertTitle>
        <AlertDescription>
          <p>Request and verify a new email code to choose a new password.</p>
          <div className="acts">
            <Button asChild variant="outline" size="sm">
              <SessionBoundaryLink
                href={authPath(frontendPaths.authForgotPassword)}
              >
                Request a new code
              </SessionBoundaryLink>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        if (!hasCsrfToken) {
          return
        }

        mutation.mutate(values)
      })}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.new_password)}>
          <FieldLabel htmlFor="new-password">New password</FieldLabel>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(form.formState.errors.new_password)}
            {...form.register('new_password')}
          />
          <FieldDescription>
            Must be at least 12 characters long.
          </FieldDescription>
          <FieldError errors={[form.formState.errors.new_password]} />
        </Field>

        <Field data-invalid={Boolean(form.formState.errors.confirm_password)}>
          <FieldLabel htmlFor="confirm-password">Confirm password</FieldLabel>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(form.formState.errors.confirm_password)}
            {...form.register('confirm_password')}
          />
          <FieldError errors={[form.formState.errors.confirm_password]} />
        </Field>

        <Button
          type="submit"
          status={mutation.isPending ? 'pending' : 'idle'}
          disabled={mutation.isPending || !hasCsrfToken}
          className="w-full"
        >
          {isSessionLoading && !hasCsrfToken
            ? 'Preparing...'
            : mutation.isPending
              ? 'Resetting...'
              : 'Reset password'}
        </Button>

        <div>
          <AuthFormError message={formError ?? sessionErrorMessage} />
        </div>
      </FieldGroup>
    </form>
  )
}
