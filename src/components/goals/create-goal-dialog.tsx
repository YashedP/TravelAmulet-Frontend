'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { createGoal, invalidateGoalsCollections } from '@/lib/api/goals'
import { hasProblemCode } from '@/lib/api/problem'
import {
  invalidateSession,
  useBrowserSessionCsrf,
  useSessionQuery,
} from '@/lib/api/session'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { createGoalSchema } from '@/lib/forms/schema'

import {
  goalLimitToastTitle,
  goalLimitUpgradeToastDescription,
} from './goal-utils'
import {
  goalCreationConflictMessage,
  isGoalCreationConflict,
} from './goal-create-utils'

type CreateGoalFormValues = z.infer<typeof createGoalSchema>

export function CreateGoalDialog() {
  const queryClient = useQueryClient()
  const sessionQuery = useSessionQuery()
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState<string>()
  const { csrfTokenValue, hasCsrfToken } = useBrowserSessionCsrf(
    sessionQuery.data,
  )
  const userId = sessionQuery.data?.user?.id
  const form = useForm<CreateGoalFormValues>({
    resolver: zodResolver(createGoalSchema),
    defaultValues: {
      title: '',
      description: '',
    },
  })

  const createMutation = useMutation({
    mutationFn: (values: CreateGoalFormValues) =>
      createGoal(
        {
          title: values.title,
          description: values.description,
        },
        () => csrfTokenValue,
      ),
    onSuccess: async () => {
      setFormError(undefined)
      form.reset()
      setOpen(false)
      toast.success('Success', {
        description: 'Goal created successfully',
      })
      await invalidateGoalsCollections(queryClient, userId)
    },
    onError: async (error) => {
      if (isGoalCreationConflict(error)) {
        setFormError(goalCreationConflictMessage)
        await Promise.all([
          invalidateSession(queryClient),
          invalidateGoalsCollections(queryClient, userId),
        ])
        return
      }

      if (hasProblemCode(error, 'goal_limit_reached')) {
        setFormError(undefined)
        form.reset()
        setOpen(false)
        toast.error(goalLimitToastTitle(sessionQuery.data), {
          description: goalLimitUpgradeToastDescription(sessionQuery.data),
        })
        await invalidateGoalsCollections(queryClient, userId)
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

  const disabled =
    createMutation.isPending || sessionQuery.isPending || !hasCsrfToken

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)

        if (!nextOpen) {
          form.reset()
          setFormError(undefined)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <PlusIcon data-icon="inline-start" />
          Start New Goal
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div className="pg-goals goal-create-dialog">
          <DialogHeader>
            <DialogTitle>Start New Goal</DialogTitle>
            <DialogDescription>
              Choose something worth doing 100 times.
            </DialogDescription>
          </DialogHeader>

          <form
            id="create-goal-form"
            onSubmit={form.handleSubmit((values) => {
              if (!hasCsrfToken) {
                return
              }

              createMutation.mutate(values)
            })}
            noValidate
          >
            <FieldGroup>
              <Field data-invalid={Boolean(form.formState.errors.title)}>
                <FieldLabel htmlFor="goal-title">Goal Title</FieldLabel>
                <Input
                  id="goal-title"
                  type="text"
                  placeholder="e.g., Learn Spanish, Do 100 Pushups"
                  aria-invalid={Boolean(form.formState.errors.title)}
                  autoFocus
                  {...form.register('title')}
                />
                <FieldError errors={[form.formState.errors.title]} />
              </Field>

              <Field data-invalid={Boolean(form.formState.errors.description)}>
                <FieldLabel htmlFor="goal-description">Description</FieldLabel>
                <Textarea
                  id="goal-description"
                  placeholder="What do you want to achieve?"
                  rows={4}
                  aria-invalid={Boolean(form.formState.errors.description)}
                  {...form.register('description')}
                />
                <FieldError errors={[form.formState.errors.description]} />
              </Field>

              {(formError || sessionQuery.error) && (
                <FieldError>
                  {formError ??
                    'A secure session could not be prepared. Refresh the page and try again.'}
                </FieldError>
              )}
            </FieldGroup>
          </form>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" form="create-goal-form" disabled={disabled}>
              {sessionQuery.isPending && !hasCsrfToken
                ? 'Preparing...'
                : createMutation.isPending
                  ? 'Starting...'
                  : 'Start Goal'}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
