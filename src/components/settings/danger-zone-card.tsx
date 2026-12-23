'use client'
import { SettingsFloat } from './settings-float'
import { Setting, SettingBlock } from './setting'
import { useDialogFriction } from '@/components/ui/dialog-friction'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { frontendPaths } from '@/config/paths'
import { deleteAccount } from '@/lib/api/account'
import { clearAuthenticatedSession } from '@/lib/api/session'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { deleteAccountSchema } from '@/lib/forms/schema'

import {
  accountDeletionBlocker,
  accountDeletionBlockerPresentation,
  type AccountDeletionBlocker,
  isRecentAuthRequired,
} from './settings-utils'

type DeleteAccountFormValues = z.infer<typeof deleteAccountSchema>

type DangerZoneCardProps = {
  billingEnabled: boolean
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  recentAuthVerified: boolean
  requestRecentAuth: (retry: () => void) => void
}

export function DangerZoneCard({
  billingEnabled,
  csrfToken,
  hasCsrfToken,
  recentAuthVerified,
  requestRecentAuth,
}: DangerZoneCardProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState<string>()
  const [deletionBlocker, setDeletionBlocker] =
    useState<AccountDeletionBlocker>()
  const form = useForm<DeleteAccountFormValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: {
      delete_confirmation: '' as DeleteAccountFormValues['delete_confirmation'],
    },
  })
  const deletionBlockerPresentation = deletionBlocker
    ? accountDeletionBlockerPresentation(deletionBlocker, billingEnabled)
    : undefined
  const mutation = useMutation({
    mutationFn: (values: DeleteAccountFormValues) =>
      deleteAccount(values, csrfToken),
    onMutate: () => {
      setFormError(undefined)
      setDeletionBlocker(undefined)
    },
    onSuccess: async () => {
      await clearAuthenticatedSession(queryClient)
      router.replace(frontendPaths.home)
      router.refresh()
    },
    onError: (error, values) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => mutation.mutate(values))
        return
      }

      const blocker = accountDeletionBlocker(error)

      if (blocker) {
        setDeletionBlocker(blocker)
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
    <SettingBlock id="danger">
      <Setting
        title="Delete account"
        description="Once you delete your account, there is no going back. Please be certain."
      >
        <AlertDialog
          open={open}
          onOpenChange={(nextOpen) => {
            if (mutation.isPending) return
            // who is asking comes before the question itself
            if (nextOpen && !recentAuthVerified) {
              requestRecentAuth(() => setOpen(true))
              return
            }
            setOpen(nextOpen)
            if (!nextOpen) {
              form.reset({
                delete_confirmation:
                  '' as DeleteAccountFormValues['delete_confirmation'],
              })
              setFormError(undefined)
              setDeletionBlocker(undefined)
            }
          }}
        >
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm" aria-label="Delete account">
              Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent typed="DELETE" hold="delete">
            <SettingsFloat>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete account</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete your account and all associated
                  data including your profile, files, and settings. This action
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <FieldError
                errors={[form.formState.errors.delete_confirmation]}
              />
              {deletionBlockerPresentation && (
                <p className="help" role="alert">
                  {deletionBlockerPresentation.message}{' '}
                  {deletionBlockerPresentation.showBillingLink ? (
                    <SessionBoundaryLink href={frontendPaths.appBilling}>
                      Open billing
                    </SessionBoundaryLink>
                  ) : null}
                </p>
              )}
              <FieldError>{formError}</FieldError>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={mutation.isPending}>
                  Cancel
                </AlertDialogCancel>
                <DeleteAccountAction
                  pending={mutation.isPending}
                  disabled={!hasCsrfToken || mutation.isPending}
                  onConfirm={(confirmation) => {
                    form.setValue(
                      'delete_confirmation',
                      confirmation as DeleteAccountFormValues['delete_confirmation'],
                    )
                    void form.handleSubmit((values) => {
                      if (hasCsrfToken && !mutation.isPending)
                        mutation.mutate(values)
                    })()
                  }}
                />
              </AlertDialogFooter>
            </SettingsFloat>
          </AlertDialogContent>
        </AlertDialog>
      </Setting>
    </SettingBlock>
  )
}

function DeleteAccountAction({
  pending,
  disabled,
  onConfirm,
}: {
  pending: boolean
  disabled: boolean
  onConfirm: (confirmation: string) => void
}) {
  const { value } = useDialogFriction()
  return (
    <AlertDialogAction
      variant="destructive"
      disabled={disabled}
      onClick={(event) => {
        event.preventDefault()
        onConfirm(value)
      }}
    >
      {pending ? 'Deleting...' : 'Yes, delete my account'}
    </AlertDialogAction>
  )
}
