'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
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
import { updateProfileName } from '@/lib/api/account'
import { patchSessionProfile } from '@/lib/api/session'
import type { SessionResponse } from '@/lib/api/types'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { profileNameSchema } from '@/lib/forms/schema'

import { Setting } from './setting'
import { SettingsFloat } from './settings-float'
import { useFocusBack } from './use-focus-back'

type ProfileNameFormValues = z.infer<typeof profileNameSchema>

type ProfileNameCardProps = {
  session: SessionResponse
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
}

export function ProfileNameCard(props: ProfileNameCardProps) {
  const [open, setOpen] = useState(false)
  const [changeRef, focusChange] = useFocusBack()
  const [pending, setPending] = useState(false)
  return (
    <>
      <Setting
        id="profile"
        title="Name"
        description={props.session.profile?.name || 'Not set'}
      >
        <Button
          ref={changeRef}
          type="button"
          variant="secondary"
          size="sm"
          aria-haspopup="dialog"
          aria-label="Change name"
          onClick={() => setOpen(true)}
        >
          Change
        </Button>
      </Setting>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) setOpen(next)
        }}
      >
        <DialogContent onCloseAutoFocus={focusChange}>
          <SettingsFloat>
            <DialogHeader>
              <DialogTitle>Change name</DialogTitle>
            </DialogHeader>
            <ProfileNameForm
              {...props}
              onPending={setPending}
              onDone={() => setOpen(false)}
            />
          </SettingsFloat>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ProfileNameForm({
  session,
  csrfToken,
  hasCsrfToken,
  onPending,
  onDone,
}: ProfileNameCardProps & {
  /** The window stays open while a save is under way. */
  onPending: (pending: boolean) => void
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string>()
  const form = useForm<ProfileNameFormValues>({
    resolver: zodResolver(profileNameSchema),
    defaultValues: {
      name: session.profile?.name ?? '',
    },
  })

  const mutation = useMutation({
    onMutate: () => onPending(true),
    onSettled: () => onPending(false),
    mutationFn: (values: ProfileNameFormValues) =>
      updateProfileName({ name: values.name }, csrfToken),
    onSuccess: (profile) => {
      setFormError(undefined)
      toast.success('Name updated')
      patchSessionProfile(queryClient, profile)
      onDone()
    },
    onError: (error) => {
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
      onSubmit={form.handleSubmit((values) => {
        if (!hasCsrfToken || mutation.isPending) {
          return
        }

        mutation.mutate(values)
      })}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.name)}>
          <FieldLabel htmlFor="settings-name">Name</FieldLabel>
          <Input
            id="settings-name"
            type="text"
            placeholder="Your name"
            autoComplete="name"
            aria-invalid={Boolean(form.formState.errors.name)}
            {...form.register('name')}
          />
          <FieldError errors={[form.formState.errors.name]} />
        </Field>

        <FieldError>{formError}</FieldError>

        <div className="actions">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={!hasCsrfToken || mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save name'}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
