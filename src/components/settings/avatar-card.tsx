'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { UserAvatar } from '@/components/app/user-avatar'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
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
  bumpAvatarVersion,
  deleteAvatar,
  uploadAvatar,
} from '@/lib/api/account'
import type { SessionResponse } from '@/lib/api/types'
import { formActionErrorMessage } from '@/lib/forms/problem'

import { Setting } from './setting'
import { SettingsFloat } from './settings-float'
import { useFocusBack } from './use-focus-back'
import { avatarAccept, validateAvatarFile } from './settings-utils'

type AvatarCardProps = {
  session: SessionResponse
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
}

export function AvatarCard({
  session,
  csrfToken,
  hasCsrfToken,
}: AvatarCardProps) {
  const queryClient = useQueryClient()
  const userId = session.user?.id
  const inputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string>(undefined)
  const [file, setFile] = useState<File>()
  const [previewSrc, setPreviewSrc] = useState<string>()
  const [avatarCacheKey, setAvatarCacheKey] = useState(() => Date.now())
  const [formError, setFormError] = useState<string>()
  const [open, setOpen] = useState(false)
  const [changeRef, focusChange] = useFocusBack()
  const [removeOpen, setRemoveOpen] = useState(false)

  useEffect(() => {
    return () => {
      revokePreviewUrl()
    }
  }, [])

  function revokePreviewUrl() {
    if (!previewUrlRef.current) {
      return
    }

    URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = undefined
  }

  function clearSelectedAvatar() {
    revokePreviewUrl()
    setFile(undefined)
    setPreviewSrc(undefined)

    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  function selectAvatarFile(nextFile: File | undefined) {
    const fileError = nextFile ? validateAvatarFile(nextFile) : undefined

    setFormError(fileError)

    if (!nextFile || fileError) {
      clearSelectedAvatar()
      return
    }

    revokePreviewUrl()

    const objectUrl = URL.createObjectURL(nextFile)
    previewUrlRef.current = objectUrl
    setFile(nextFile)
    setPreviewSrc(objectUrl)
  }

  function closeWindow() {
    clearSelectedAvatar()
    setFormError(undefined)
    setOpen(false)
  }

  function refreshAvatarState() {
    if (!userId) {
      return
    }

    const nextVersion = bumpAvatarVersion(queryClient, userId)

    setAvatarCacheKey(nextVersion)
  }

  const uploadMutation = useMutation({
    mutationFn: (nextFile: File) => uploadAvatar(nextFile, csrfToken),
    onSuccess: async () => {
      closeWindow()

      toast.success('Avatar uploaded')
      refreshAvatarState()
    },
    onError: (error) => {
      setFormError(formActionErrorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteAvatar(csrfToken),
    onSuccess: async () => {
      setRemoveOpen(false)

      toast.success('Avatar removed')
      refreshAvatarState()
    },
    onError: (error) => {
      toast.error(formActionErrorMessage(error))
    },
  })

  return (
    <>
      <Setting
        id="avatar"
        title="Avatar"
        description="JPEG, PNG or WebP, up to 5MB"
      >
        <UserAvatar
          session={session}
          className="size-7"
          cacheKey={avatarCacheKey}
        />
        <Button
          ref={changeRef}
          type="button"
          variant="secondary"
          size="sm"
          aria-haspopup="dialog"
          aria-label="Change avatar"
          onClick={() => setOpen(true)}
        >
          Change
        </Button>
      </Setting>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (uploadMutation.isPending) return
          if (next) setOpen(true)
          else closeWindow()
        }}
      >
        <DialogContent onCloseAutoFocus={focusChange}>
          <SettingsFloat>
            <DialogHeader>
              <DialogTitle>Change avatar</DialogTitle>
              <DialogDescription>
                JPEG, PNG or WebP. Max file size 5MB.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(event) => {
                event.preventDefault()

                if (!file || !hasCsrfToken || uploadMutation.isPending) {
                  return
                }

                const fileError = validateAvatarFile(file)
                if (fileError) {
                  setFormError(fileError)
                  return
                }

                uploadMutation.mutate(file)
              }}
            >
              <FieldGroup>
                <div className="avatar-choice">
                  <UserAvatar
                    session={session}
                    className="size-20"
                    src={previewSrc}
                    cacheKey={avatarCacheKey}
                  />
                  <Field>
                    <FieldLabel hidden htmlFor="settings-avatar">
                      Choose image
                    </FieldLabel>
                    <Input
                      ref={inputRef}
                      id="settings-avatar"
                      type="file"
                      hidden
                      accept={avatarAccept}
                      onChange={(event) => {
                        const nextFile = event.target.files?.[0]
                        selectAvatarFile(nextFile)
                      }}
                    />
                    <div className="acts">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={uploadMutation.isPending}
                        onClick={() => inputRef.current?.click()}
                      >
                        Choose image
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={uploadMutation.isPending}
                        onClick={() => {
                          // one window at a time: the question takes this one's place
                          closeWindow()
                          setRemoveOpen(true)
                        }}
                      >
                        Remove avatar
                      </Button>
                    </div>
                    {file && <span className="small">{file.name}</span>}
                  </Field>
                </div>

                <FieldError>{formError}</FieldError>

                <div className="actions">
                  <DialogClose asChild>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={uploadMutation.isPending}
                    >
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button
                    type="submit"
                    disabled={
                      !file || !hasCsrfToken || uploadMutation.isPending
                    }
                  >
                    {uploadMutation.isPending
                      ? 'Uploading...'
                      : 'Upload avatar'}
                  </Button>
                </div>
              </FieldGroup>
            </form>
          </SettingsFloat>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={removeOpen}
        onOpenChange={(next) => {
          if (!deleteMutation.isPending) setRemoveOpen(next)
        }}
      >
        <AlertDialogContent onCloseAutoFocus={focusChange}>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove avatar</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove your avatar? This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!hasCsrfToken || deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault()
                deleteMutation.mutate()
              }}
            >
              {deleteMutation.isPending ? 'Removing...' : 'Remove'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
