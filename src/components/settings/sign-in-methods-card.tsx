'use client'
import { SettingsFloat } from './settings-float'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Setting, SettingBlock } from './setting'
import { SignInMethodsLoading } from './settings-loading'
import { useFocusBack } from './use-focus-back'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { frontendPaths } from '@/config/paths'
import {
  accountQueryKeys,
  changeAccountPassword,
  connectOAuthProvider,
  disconnectOAuthProvider,
  removeAccountPassword,
  setAccountPassword,
  signInMethodsQueryOptions,
} from '@/lib/api/account'
import { buildApiBrowserUrl } from '@/lib/api/client'
import { invalidateSession, patchSessionUserFields } from '@/lib/api/session'
import type {
  OAuthIdentity,
  OAuthProvider,
  SessionResponse,
} from '@/lib/api/types'
import { writeAuthReturnIntent } from '@/lib/auth/recent-auth-return-intent'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { changePasswordSchema, setPasswordSchema } from '@/lib/forms/schema'

import {
  configuredOAuthProviders,
  isRecentAuthRequired,
  providerLabel,
} from './settings-utils'

type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>
type SetPasswordFormValues = z.infer<typeof setPasswordSchema>

type SignInMethodsCardProps = {
  session: SessionResponse
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  recentAuthVerified: boolean
  requestRecentAuth: (retry: () => void) => void
}

export function SignInMethodsCard({
  session,
  csrfToken,
  hasCsrfToken,
  recentAuthVerified,
  requestRecentAuth,
}: SignInMethodsCardProps) {
  const queryClient = useQueryClient()
  const userId = session.user?.id
  const signInMethodsQuery = useQuery(signInMethodsQueryOptions(userId))
  const signInMethods = signInMethodsQuery.data
  const signInMethodsError = signInMethodsQuery.isError

  async function refreshAuthState(hasPassword?: boolean) {
    if (!userId) {
      return
    }

    await queryClient.invalidateQueries({
      queryKey: accountQueryKeys.signInMethods(userId),
    })

    if (hasPassword !== undefined) {
      patchSessionUserFields(queryClient, {
        has_password: hasPassword,
      })
    }
  }

  // A password change ends every other session and replaces the current one
  // (new session ID, new auth cookies), so the sessions list and the browser
  // session, including its recent-auth state, must be read again.
  async function refreshAfterPasswordChange() {
    if (!userId) {
      return
    }

    await Promise.all([
      refreshAuthState(),
      queryClient.invalidateQueries({
        queryKey: accountQueryKeys.sessions(userId),
      }),
      invalidateSession(queryClient),
    ])
  }

  if (!signInMethods) {
    return (
      <SettingBlock id="methods" title="Sign-in methods">
        {signInMethodsError ? (
          <div className="sitems-note">
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>Sign-in methods could not load</AlertTitle>
              <AlertDescription>
                Refresh this section before changing password or connected
                identity settings.
              </AlertDescription>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={signInMethodsQuery.isFetching}
                onClick={() => void signInMethodsQuery.refetch()}
              >
                <RotateCw aria-hidden="true" />
                {signInMethodsQuery.isFetching ? 'Trying...' : 'Try again'}
              </Button>
            </Alert>
          </div>
        ) : (
          <SignInMethodsLoading providers={configuredOAuthProviders(session)} />
        )}
      </SettingBlock>
    )
  }

  const passwordEnabled = signInMethods.password.enabled
  const emailCodeEmail = signInMethods.email_code.email || session.user?.email

  return (
    <SettingBlock id="methods" title="Sign-in methods">
      <Setting
        title="Email code"
        description={
          emailCodeEmail
            ? `Sent to ${emailCodeEmail}`
            : 'This account has no email to send codes to'
        }
      >
        {emailCodeEmail && <span className="small">Always on</span>}
      </Setting>

      <PasswordMethod
        passwordEnabled={passwordEnabled}
        recentAuthVerified={recentAuthVerified}
        csrfToken={csrfToken}
        hasCsrfToken={hasCsrfToken}
        onChanged={refreshAuthState}
        onPasswordChanged={refreshAfterPasswordChange}
        requestRecentAuth={requestRecentAuth}
      />

      {configuredOAuthProviders(session).map((provider) => (
        <OAuthMethod
          key={provider}
          provider={provider}
          identity={signInMethods.oauth_identities.find(
            (identity) => identity.provider === provider,
          )}
          userId={userId}
          recentAuthVerified={recentAuthVerified}
          csrfToken={csrfToken}
          hasCsrfToken={hasCsrfToken}
          requestRecentAuth={requestRecentAuth}
          onChanged={refreshAuthState}
        />
      ))}
    </SettingBlock>
  )
}

function PasswordMethod({
  passwordEnabled,
  recentAuthVerified,
  csrfToken,
  hasCsrfToken,
  onChanged,
  onPasswordChanged,
  requestRecentAuth,
}: {
  passwordEnabled: boolean
  recentAuthVerified: boolean
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  onChanged: (hasPassword?: boolean) => Promise<void>
  // A password change replaces the current session, so it refreshes more
  // than the sign-in methods.
  onPasswordChanged: () => Promise<void>
  requestRecentAuth: (retry: () => void) => void
}) {
  const [open, setOpen] = useState(false)
  const [formRef, focusForm] = useFocusBack()
  const [removeOpen, setRemoveOpen] = useState(false)
  const dialogId = useId()
  const passwordMutationKey = ['settings', 'password', dialogId]
  const passwordPending =
    useIsMutating({ mutationKey: passwordMutationKey }) > 0
  const removeMutation = useMutation({
    mutationFn: () => removeAccountPassword(csrfToken),
    onSuccess: async () => {
      setRemoveOpen(false)
      setOpen(false)
      toast.success('Password removed')
      await onChanged(false)
    },
    onError: (error) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => removeMutation.mutate())
        return
      }

      toast.error(formActionErrorMessage(error))
    },
  })
  const openForm = () =>
    recentAuthVerified ? setOpen(true) : requestRecentAuth(() => setOpen(true))
  const formOpen = open && recentAuthVerified

  return (
    <>
      <Setting
        title="Password"
        description={passwordEnabled ? 'Set' : 'Not set'}
      >
        {passwordEnabled ? (
          <>
            <AlertDialog
              open={removeOpen}
              onOpenChange={(nextOpen) => {
                if (removeMutation.isPending) return
                setRemoveOpen(nextOpen)
              }}
            >
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove password"
                onClick={() =>
                  recentAuthVerified
                    ? setRemoveOpen(true)
                    : requestRecentAuth(() => setRemoveOpen(true))
                }
              >
                Remove
              </Button>
              <AlertDialogContent>
                <SettingsFloat>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove password</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure? You will only be able to sign in with
                      another available method, such as email codes.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={removeMutation.isPending}>
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      disabled={!hasCsrfToken || removeMutation.isPending}
                      onClick={(event) => {
                        event.preventDefault()
                        removeMutation.mutate()
                      }}
                    >
                      {removeMutation.isPending
                        ? 'Removing...'
                        : 'Remove password'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </SettingsFloat>
              </AlertDialogContent>
            </AlertDialog>
            <Button
              ref={formRef}
              type="button"
              variant="secondary"
              size="sm"
              aria-haspopup="dialog"
              aria-label="Change password"
              onClick={openForm}
            >
              Change
            </Button>
          </>
        ) : (
          <Button
            ref={formRef}
            type="button"
            variant="secondary"
            size="sm"
            aria-haspopup="dialog"
            aria-label="Set password"
            onClick={openForm}
          >
            Set
          </Button>
        )}
      </Setting>
      <Dialog
        open={formOpen}
        onOpenChange={(nextOpen) => {
          if (passwordPending) return
          setOpen(nextOpen)
        }}
      >
        <DialogContent onCloseAutoFocus={focusForm}>
          <SettingsFloat>
            <DialogHeader>
              <DialogTitle>
                {passwordEnabled ? 'Change password' : 'Set password'}
              </DialogTitle>
            </DialogHeader>
            {passwordEnabled ? (
              <ChangePasswordForm
                mutationKey={passwordMutationKey}
                csrfToken={csrfToken}
                hasCsrfToken={hasCsrfToken}
                onChanged={async () => {
                  setOpen(false)
                  await onPasswordChanged()
                }}
                requestRecentAuth={requestRecentAuth}
              />
            ) : (
              <SetPasswordForm
                mutationKey={passwordMutationKey}
                csrfToken={csrfToken}
                hasCsrfToken={hasCsrfToken}
                onChanged={async (hasPassword) => {
                  setOpen(false)
                  await onChanged(hasPassword)
                }}
                requestRecentAuth={requestRecentAuth}
              />
            )}
          </SettingsFloat>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ChangePasswordForm({
  mutationKey,
  csrfToken,
  hasCsrfToken,
  onChanged,
  requestRecentAuth,
}: {
  mutationKey: string[]
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  onChanged: (hasPassword?: boolean) => Promise<void>
  requestRecentAuth: (retry: () => void) => void
}) {
  const [formError, setFormError] = useState<string>()
  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
  })

  const changeMutation = useMutation({
    mutationKey,
    mutationFn: (values: ChangePasswordFormValues) =>
      changeAccountPassword(values, csrfToken),
    onSuccess: async () => {
      setFormError(undefined)
      form.reset()
      toast.success('Password updated')
      await onChanged()
    },
    onError: (error, values) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => changeMutation.mutate(values))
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
      onSubmit={form.handleSubmit((values) => {
        if (!hasCsrfToken || changeMutation.isPending) {
          return
        }

        changeMutation.mutate(values)
      })}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.current_password)}>
          <FieldLabel htmlFor="current-password">Current password</FieldLabel>
          <Input
            id="current-password"
            type="password"
            placeholder="Enter current password"
            autoComplete="current-password"
            aria-invalid={Boolean(form.formState.errors.current_password)}
            {...form.register('current_password')}
          />
          <FieldError errors={[form.formState.errors.current_password]} />
        </Field>

        <Field data-invalid={Boolean(form.formState.errors.new_password)}>
          <FieldLabel htmlFor="new-settings-password">New password</FieldLabel>
          <Input
            id="new-settings-password"
            type="password"
            placeholder="Enter new password"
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
          <FieldLabel htmlFor="confirm-settings-password">
            Confirm new password
          </FieldLabel>
          <Input
            id="confirm-settings-password"
            type="password"
            placeholder="Confirm new password"
            autoComplete="new-password"
            aria-invalid={Boolean(form.formState.errors.confirm_password)}
            {...form.register('confirm_password')}
          />
          <FieldError errors={[form.formState.errors.confirm_password]} />
        </Field>

        <FieldError>{formError}</FieldError>

        <div className="actions">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              disabled={changeMutation.isPending}
            >
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="submit"
            disabled={!hasCsrfToken || changeMutation.isPending}
          >
            {changeMutation.isPending ? 'Changing...' : 'Change password'}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}

function SetPasswordForm({
  mutationKey,
  csrfToken,
  hasCsrfToken,
  onChanged,
  requestRecentAuth,
}: {
  mutationKey: string[]
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  onChanged: (hasPassword?: boolean) => Promise<void>
  requestRecentAuth: (retry: () => void) => void
}) {
  const [formError, setFormError] = useState<string>()
  const form = useForm<SetPasswordFormValues>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: {
      new_password: '',
      confirm_password: '',
    },
  })

  const mutation = useMutation({
    mutationKey,
    mutationFn: (values: SetPasswordFormValues) =>
      setAccountPassword(values, csrfToken),
    onSuccess: async () => {
      setFormError(undefined)
      form.reset()
      toast.success('Password set')
      await onChanged(true)
    },
    onError: (error, values) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => mutation.mutate(values))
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
      onSubmit={form.handleSubmit((values) => {
        if (!hasCsrfToken || mutation.isPending) {
          return
        }

        mutation.mutate(values)
      })}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.new_password)}>
          <FieldLabel htmlFor="set-settings-password">New password</FieldLabel>
          <Input
            id="set-settings-password"
            type="password"
            placeholder="Enter new password"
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
          <FieldLabel htmlFor="set-confirm-settings-password">
            Confirm password
          </FieldLabel>
          <Input
            id="set-confirm-settings-password"
            type="password"
            placeholder="Confirm new password"
            autoComplete="new-password"
            aria-invalid={Boolean(form.formState.errors.confirm_password)}
            {...form.register('confirm_password')}
          />
          <FieldError errors={[form.formState.errors.confirm_password]} />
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
            {mutation.isPending ? 'Setting...' : 'Set password'}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}

function OAuthMethod({
  provider,
  identity,
  userId,
  recentAuthVerified,
  csrfToken,
  hasCsrfToken,
  requestRecentAuth,
  onChanged,
}: {
  provider: OAuthProvider
  identity?: OAuthIdentity
  userId?: string
  recentAuthVerified: boolean
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  requestRecentAuth: (retry: () => void) => void
  onChanged: (hasPassword?: boolean) => Promise<void>
}) {
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const label = providerLabel(provider)

  const connectMutation = useMutation({
    mutationFn: () => connectOAuthProvider(provider, csrfToken),
    onSuccess: async (response) => {
      if (response.authorization_url) {
        if (userId) {
          writeAuthReturnIntent({
            userId,
            flow: 'oauth_connect',
            returnPath: frontendPaths.appSettings,
            surface: 'security',
          })
        }
        window.location.assign(buildApiBrowserUrl(response.authorization_url))
        return
      }

      await onChanged()
    },
    onError: (error) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => connectMutation.mutate())
        return
      }

      toast.error(formActionErrorMessage(error))
    },
  })

  const disconnectMutation = useMutation({
    mutationFn: () => disconnectOAuthProvider(provider, csrfToken),
    onSuccess: async () => {
      setDisconnectOpen(false)
      toast.success(`${label} disconnected`)
      await onChanged()
    },
    onError: (error) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => disconnectMutation.mutate())
        return
      }

      toast.error(formActionErrorMessage(error))
    },
  })

  return (
    <Setting
      title={label}
      description={
        identity ? `Connected as ${identity.provider_email}` : 'Not connected'
      }
    >
      {identity ? (
        <AlertDialog
          open={disconnectOpen}
          onOpenChange={(nextOpen) => {
            if (disconnectMutation.isPending) return
            // who is asking comes before the question itself
            if (nextOpen && !recentAuthVerified)
              requestRecentAuth(() => setDisconnectOpen(true))
            else setDisconnectOpen(nextOpen)
          }}
        >
          <AlertDialogTrigger asChild>
            <Button variant="secondary" size="sm">
              Disconnect
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <SettingsFloat>
              <AlertDialogHeader>
                <AlertDialogTitle>Disconnect {label}</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes only the {label} identity from this account. Your
                  account email and other sign-in methods stay unchanged.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={disconnectMutation.isPending}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={!hasCsrfToken || disconnectMutation.isPending}
                  onClick={(event) => {
                    event.preventDefault()
                    disconnectMutation.mutate()
                  }}
                >
                  {disconnectMutation.isPending
                    ? 'Disconnecting...'
                    : 'Disconnect'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </SettingsFloat>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!hasCsrfToken || connectMutation.isPending}
          onClick={() =>
            recentAuthVerified
              ? connectMutation.mutate()
              : requestRecentAuth(() => connectMutation.mutate())
          }
        >
          {connectMutation.isPending ? 'Connecting...' : 'Connect'}
        </Button>
      )}
    </Setting>
  )
}
