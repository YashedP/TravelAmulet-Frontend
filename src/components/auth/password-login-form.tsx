'use client'
import { Check } from 'lucide-react'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'

import { useAuthFeedback } from '@/components/auth/use-auth-feedback'
import { AuthFormError } from '@/components/auth/auth-form-error'
import { useAuthPath, useSaving } from '@/components/auth/saving'
import { useAuthSession } from '@/components/auth/use-auth-session'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { frontendPaths } from '@/config/paths'
import { Input } from '@/components/ui/input'
import { signInWithPassword } from '@/lib/api/auth'
import { hasProblemCode } from '@/lib/api/problem'
import { setSession } from '@/lib/api/session'
import { authPostSuccessPath } from '@/lib/auth/routes'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { passwordLoginSchema } from '@/lib/forms/schema'

type PasswordLoginFormValues = z.infer<typeof passwordLoginSchema>

export function PasswordLoginForm() {
  const router = useRouter()
  const saving = useSaving()
  const authPath = useAuthPath()
  const feedback = useAuthFeedback()
  const queryClient = useQueryClient()
  const { csrfToken, hasCsrfToken, isSessionLoading, sessionErrorMessage } =
    useAuthSession()
  const [formError, setFormError] = useState<string>()
  const form = useForm<PasswordLoginFormValues>({
    resolver: zodResolver(passwordLoginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: PasswordLoginFormValues) =>
      signInWithPassword(values, csrfToken),
    onSuccess: async (session) => {
      // the session is signed in whether or not the success display finishes (leaving the page cuts it short)
      const shown = await feedback.complete()
      setSession(queryClient, session)
      if (!shown) return
      setFormError(undefined)
      router.replace(authPostSuccessPath(session, saving))
    },
    onError: (error) => {
      feedback.refuse()
      if (hasProblemCode(error, 'invalid_credentials')) {
        form.setError('email', {
          type: 'server',
          message: 'Email or password is incorrect.',
        })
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

  return (
    <form
      onSubmit={form.handleSubmit(
        (values) => {
          if (
            !hasCsrfToken ||
            mutation.isPending ||
            feedback.status === 'done'
          ) {
            return
          }

          feedback.reset()
          mutation.mutate(values)
        },
        () => feedback.refuse(),
      )}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.email)}>
          <FieldLabel htmlFor="password-email">Email</FieldLabel>
          <Input
            id="password-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(form.formState.errors.email)}
            {...form.register('email')}
          />
          <FieldError errors={[form.formState.errors.email]} />
        </Field>

        <Field data-invalid={Boolean(form.formState.errors.password)}>
          <span className="lrow">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Button asChild variant="ghost" size="sm">
              <SessionBoundaryLink
                href={authPath(frontendPaths.authForgotPassword)}
              >
                Forgot password?
              </SessionBoundaryLink>
            </Button>
          </span>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(form.formState.errors.password)}
            {...form.register('password')}
          />
          <FieldError errors={[form.formState.errors.password]} />
        </Field>

        <Button
          type="submit"
          status={
            mutation.isPending && feedback.status !== 'done'
              ? 'pending'
              : feedback.status
          }
          doneLabel={
            <>
              <Check aria-hidden="true" />
              Continue
            </>
          }
          errorLabel="Try again"
          disabled={
            mutation.isPending || feedback.status === 'done' || !hasCsrfToken
          }
          className="w-full"
        >
          {isSessionLoading && !hasCsrfToken
            ? 'Preparing...'
            : mutation.isPending
              ? 'Signing in...'
              : 'Sign in'}
        </Button>

        <div>
          <AuthFormError message={formError ?? sessionErrorMessage} />
        </div>
      </FieldGroup>
    </form>
  )
}
