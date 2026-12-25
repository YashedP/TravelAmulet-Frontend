'use client'
import { Check, LogOut } from 'lucide-react'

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
import { Input } from '@/components/ui/input'
import { frontendPaths } from '@/config/paths'
import { completeOnboarding } from '@/lib/api/auth'
import {
  clearAuthenticatedSession,
  getSession,
  setSession,
  signOutBrowserSession,
} from '@/lib/api/session'
import { authPostSuccessPath } from '@/lib/auth/routes'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { onboardingSchema } from '@/lib/forms/schema'

type OnboardingFormValues = z.infer<typeof onboardingSchema>

export function OnboardingForm() {
  const router = useRouter()
  const saving = useSaving()
  const authPath = useAuthPath()
  const feedback = useAuthFeedback()
  const queryClient = useQueryClient()
  const { csrfToken, hasCsrfToken, isSessionLoading, sessionErrorMessage } =
    useAuthSession()
  const [formError, setFormError] = useState<string>()
  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: '',
    },
  })

  const onboardingMutation = useMutation({
    mutationFn: async (values: OnboardingFormValues) => {
      await completeOnboarding(values, csrfToken)
      return getSession()
    },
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
      const hasFieldErrors = applyProblemFieldErrors(error, form.setError)

      if (hasFieldErrors) {
        setFormError(undefined)
        return
      }

      setFormError(formActionErrorMessage(error))
    },
  })

  const logoutMutation = useMutation({
    mutationFn: () => signOutBrowserSession(queryClient),
    onSuccess: async () => {
      await clearAuthenticatedSession(queryClient)
      router.push(authPath(frontendPaths.auth))
    },
    onError: (error) => {
      setFormError(formActionErrorMessage(error))
    },
  })

  const busy =
    onboardingMutation.isPending ||
    logoutMutation.isPending ||
    feedback.status === 'done' ||
    !hasCsrfToken

  return (
    <form
      onSubmit={form.handleSubmit(
        (values) => {
          if (
            !hasCsrfToken ||
            onboardingMutation.isPending ||
            logoutMutation.isPending ||
            feedback.status === 'done'
          ) {
            return
          }

          feedback.reset()
          onboardingMutation.mutate(values)
        },
        () => feedback.refuse(),
      )}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.name)}>
          <FieldLabel htmlFor="profile-name">Name</FieldLabel>
          <Input
            id="profile-name"
            type="text"
            autoComplete="name"
            placeholder="Name"
            aria-invalid={Boolean(form.formState.errors.name)}
            {...form.register('name')}
          />
          <FieldError errors={[form.formState.errors.name]} />
        </Field>

        <Button
          type="submit"
          status={
            onboardingMutation.isPending && feedback.status !== 'done'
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
          disabled={busy}
          className="w-full"
        >
          {isSessionLoading && !hasCsrfToken
            ? 'Preparing...'
            : onboardingMutation.isPending
              ? 'Saving...'
              : 'Continue'}
        </Button>

        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (!hasCsrfToken) {
              return
            }

            logoutMutation.mutate()
          }}
        >
          <LogOut aria-hidden="true" />
          Not you? Sign out
        </Button>

        <div>
          <AuthFormError message={formError ?? sessionErrorMessage} />
        </div>
      </FieldGroup>
    </form>
  )
}
