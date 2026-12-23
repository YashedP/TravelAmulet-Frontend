'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  CheckIcon,
  EllipsisVerticalIcon,
  MoveLeftIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'

import { AppPage } from '@/components/app/app-page'
import { WarmLink } from '@/components/warm-link'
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { TemporalInput } from '@/components/ui/temporal-input'
import { Textarea } from '@/components/ui/textarea'
import { frontendPaths } from '@/config/paths'
import {
  completeGoalEntry,
  deleteGoal,
  goalDetailQueryOptions,
  goalsQueryKeys,
  invalidateGoalDetail,
  invalidateGoalsCollections,
  removeGoalDetail,
  uncompleteGoalEntry,
  updateGoal,
  updateGoalEntry,
} from '@/lib/api/goals'
import { hasProblemCode, problemMessage } from '@/lib/api/problem'
import {
  sessionCsrfUnavailable,
  useBrowserSessionCsrf,
  useSessionQuery,
} from '@/lib/api/session'
import type { Goal, GoalDetailResponse, GoalEntry } from '@/lib/api/types'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { updateGoalEntrySchema, updateGoalSchema } from '@/lib/forms/schema'

import { GoalStatusBadge } from './goal-status-badge'
import {
  goalEntriesWithNotes,
  goalEntryByStep,
  goalProgressPercent,
  goalProgressValue,
  goalStepValues,
  goalTotalSteps,
  latestCompletedStep,
} from './goal-utils'

type GoalDetailViewProps = {
  goalId: string
}

type UpdateGoalFormValues = z.infer<typeof updateGoalSchema>
type UpdateGoalEntryFormValues = z.infer<typeof updateGoalEntrySchema>

const staleStepCodes = ['invalid_step', 'goal_already_completed'] as const

export function GoalDetailView({ goalId }: GoalDetailViewProps) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const sessionQuery = useSessionQuery()
  const userId = sessionQuery.data?.user?.id
  const { csrfTokenValue, hasCsrfToken } = useBrowserSessionCsrf(
    sessionQuery.data,
  )
  const hasSessionIssue = sessionCsrfUnavailable(
    {
      isError: sessionQuery.isError,
      isFetchedAfterMount: sessionQuery.isFetchedAfterMount,
      isFetching: sessionQuery.isFetching,
    },
    hasCsrfToken,
  )
  const [selectedEntry, setSelectedEntry] = useState<GoalEntry>()
  const [editGoalOpen, setEditGoalOpen] = useState(false)
  const [deleteGoalOpen, setDeleteGoalOpen] = useState(false)

  const detailQuery = useQuery(goalDetailQueryOptions(userId, goalId))

  const detail = detailQuery.data
  const goal = detail?.goal
  const entries = detail?.entries ?? []

  const setDetail = (nextDetail: GoalDetailResponse) => {
    if (!userId) {
      return
    }

    queryClient.setQueryData(goalsQueryKeys.detail(userId, goalId), nextDetail)
  }

  const updateDetailAndCollections = async (nextDetail: GoalDetailResponse) => {
    setDetail(nextDetail)
    await invalidateGoalsCollections(queryClient, userId)
  }

  const refetchDetail = async () => {
    await invalidateGoalDetail(queryClient, userId, goalId)
  }

  const completeMutation = useMutation({
    mutationFn: (step: number) =>
      completeGoalEntry(goalId, step, () => csrfTokenValue),
    onSuccess: async (nextDetail, step) => {
      toast.success('Step completed', {
        description: `Step ${step} marked complete.`,
      })
      await updateDetailAndCollections(nextDetail)
    },
    onError: async (error) => {
      toast.error('Step could not be completed', {
        description: problemMessage(error),
      })

      if (isStaleStepError(error)) {
        await refetchDetail()
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteGoal(goalId, () => csrfTokenValue),
    onSuccess: async () => {
      toast.success('Goal deleted', {
        description: 'Goal deleted successfully.',
      })
      removeGoalDetail(queryClient, userId, goalId)
      await invalidateGoalsCollections(queryClient, userId)
      router.push(frontendPaths.appGoals)
    },
    onError: (error) => {
      toast.error('Goal could not be deleted', {
        description: problemMessage(error),
      })
    },
  })

  const uncompleteMutation = useMutation({
    mutationFn: (step: number) =>
      uncompleteGoalEntry(goalId, step, () => csrfTokenValue),
    onSuccess: async () => {
      setSelectedEntry(undefined)
      toast.success('Step uncompleted', {
        description: 'The latest completed step was marked incomplete.',
      })
      await invalidateGoalsCollections(queryClient, userId)
      await refetchDetail()
    },
    onError: async (error) => {
      toast.error('Step could not be uncompleted', {
        description: problemMessage(error),
      })

      if (hasProblemCode(error, 'invalid_step')) {
        await refetchDetail()
      }
    },
  })

  if (detailQuery.isPending) {
    return <GoalDetailSkeleton />
  }

  if (
    detailQuery.isError &&
    hasProblemCode(detailQuery.error, 'goal_not_found')
  ) {
    return <GoalNotFoundState />
  }

  // A failed background re-read keeps the cached goal on screen.
  if (detailQuery.isError && !detailQuery.data) {
    return (
      <GoalDetailFrame>
        <header className="head">
          <div>
            <h1>Goal could not load</h1>
          </div>
        </header>
        <div className="blk detail-error">
          <EmptyState
            role="alert"
            icon={<TriangleAlertIcon />}
            title={problemMessage(detailQuery.error)}
          />
        </div>
      </GoalDetailFrame>
    )
  }

  if (!goal) {
    return <GoalNotFoundState />
  }

  return (
    <GoalDetailFrame>
      <GoalDetailHeader goal={goal} />

      <GoalProgressLead goal={goal}>
        {hasSessionIssue && (
          <Alert>
            <AlertTitle>Secure session is not ready</AlertTitle>
            <AlertDescription>
              A secure session could not be prepared. Refresh the page and try
              again before changing this goal.
            </AlertDescription>
          </Alert>
        )}

        <GoalStepsGrid
          goal={goal}
          entries={entries}
          disabled={
            !hasCsrfToken ||
            sessionQuery.isPending ||
            completeMutation.isPending
          }
          completingStep={completeMutation.variables}
          onComplete={(step) => completeMutation.mutate(step)}
          onOpenEntry={setSelectedEntry}
        />
      </GoalProgressLead>

      <GoalNotesTimeline entries={entries} onOpenEntry={setSelectedEntry} />

      <GoalDetailSettings
        goal={goal}
        onEdit={() => setEditGoalOpen(true)}
        onDelete={() => setDeleteGoalOpen(true)}
      />

      <EditGoalDialog
        goal={goal}
        open={editGoalOpen}
        onOpenChange={setEditGoalOpen}
        csrfTokenValue={csrfTokenValue}
        hasCsrfToken={hasCsrfToken}
        onUpdated={updateDetailAndCollections}
      />

      <DeleteGoalDialog
        goal={goal}
        open={deleteGoalOpen}
        onOpenChange={setDeleteGoalOpen}
        disabled={!hasCsrfToken || deleteMutation.isPending}
        isPending={deleteMutation.isPending}
        onDelete={() => {
          if (hasCsrfToken) {
            deleteMutation.mutate()
          }
        }}
      />

      <GoalEntryDialog
        goal={goal}
        entry={selectedEntry}
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedEntry(undefined)
          }
        }}
        csrfTokenValue={csrfTokenValue}
        hasCsrfToken={hasCsrfToken}
        uncompletePending={uncompleteMutation.isPending}
        onUpdated={async (detail) => setDetail(detail)}
        onUncomplete={(step) => {
          if (hasCsrfToken) {
            uncompleteMutation.mutate(step)
          }
        }}
      />
    </GoalDetailFrame>
  )
}

function GoalDetailFrame({ children }: { children: ReactNode }) {
  return (
    <AppPage width="focused" className="pg-detail pg-goal-detail">
      <nav className="goal-detail-back">
        <Button asChild variant="ghost" size="sm">
          <WarmLink href={frontendPaths.appGoals}>
            <MoveLeftIcon data-icon="inline-start" />
            Back
          </WarmLink>
        </Button>
      </nav>
      {children}
    </AppPage>
  )
}

function GoalDetailHeader({ goal }: { goal: Goal }) {
  return (
    <header className="head">
      <div>
        <h1>
          {goal.title}
          <GoalStatusBadge status={goal.status} />
        </h1>
        {goal.description && <p className="small">{goal.description}</p>}
      </div>
    </header>
  )
}

function GoalDetailSettings({
  goal,
  onEdit,
  onDelete,
}: {
  goal: Goal
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <section className="sec">
      <div className="sec-head">
        <span>
          <h2 className="label">Details</h2>
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <EllipsisVerticalIcon />
              <span className="sr-only">Open goal actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  onEdit()
                }}
              >
                Edit Goal
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={(event) => {
                  event.preventDefault()
                  onDelete()
                }}
              >
                Delete Goal
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="blk">
        <dl className="facts">
          <dt>Goal Title</dt>
          <dd>{goal.title}</dd>
          {goal.description && (
            <>
              <dt>Description</dt>
              <dd className="goal-detail-description">{goal.description}</dd>
            </>
          )}
        </dl>
      </div>
    </section>
  )
}

function GoalProgressLead({
  goal,
  children,
}: {
  goal: Goal
  children: ReactNode
}) {
  const barRef = useRef<HTMLDivElement>(null)
  const percent = goalProgressPercent(goal)

  useEffect(() => {
    barRef.current?.style.setProperty('--goal-progress', `${percent}%`)
  }, [percent])

  return (
    <div className="lead goal-detail-lead">
      <div className="goal-detail-progress-heading">
        <span className="label">Progress</span>
        <span className="fig">
          {goalProgressValue(goal)}/{goalTotalSteps}
        </span>
      </div>
      <div
        ref={barRef}
        className="goal-detail-progress"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={0}
        aria-valuemax={goalTotalSteps}
        aria-valuenow={goalProgressValue(goal)}
      >
        <div className="goal-detail-progress-fill" />
      </div>
      {children}
    </div>
  )
}

function GoalStepsGrid({
  goal,
  entries,
  disabled,
  completingStep,
  onComplete,
  onOpenEntry,
}: {
  goal: Goal
  entries: GoalEntry[]
  disabled: boolean
  completingStep?: number
  onComplete: (step: number) => void
  onOpenEntry: (entry: GoalEntry) => void
}) {
  const entriesByStep = useMemo(() => goalEntryByStep(entries), [entries])

  return (
    <section className="goal-detail-steps">
      <h2 className="label">Steps</h2>
      <div className="goal-detail-step-grid">
        {goalStepValues().map((step) => {
          const entry = entriesByStep.get(step)
          const completed = Boolean(entry?.completed)
          const isNext = !completed && step === goal.current_step + 1
          const isLocked = !completed && step > goal.current_step + 1
          const isCompleting = completingStep === step

          return (
            <button
              key={step}
              type="button"
              disabled={disabled || isLocked || isCompleting}
              aria-label={stepCellLabel(step, completed, isNext, isLocked)}
              className="goal-detail-step"
              data-completed={completed}
              data-next={isNext}
              data-locked={isLocked}
              aria-busy={isCompleting || undefined}
              onClick={() => {
                if (completed && entry) {
                  onOpenEntry(entry)
                  return
                }

                if (isNext) {
                  onComplete(step)
                }
              }}
            >
              <span>{step}</span>
              {completed && <CheckIcon aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function GoalNotesTimeline({
  entries,
  onOpenEntry,
}: {
  entries: GoalEntry[]
  onOpenEntry: (entry: GoalEntry) => void
}) {
  const entriesWithNotes = goalEntriesWithNotes(entries)

  if (entriesWithNotes.length === 0) {
    return null
  }

  return (
    <section className="sec">
      <div className="sec-head">
        <span>
          <h2 className="label">Notes</h2>
        </span>
      </div>
      <div className="blk">
        <div className="rows">
          {entriesWithNotes.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="row goal-detail-note"
              onClick={() => onOpenEntry(entry)}
            >
              <span className="goal-detail-note-step">{entry.step}</span>
              <span className="goal-detail-note-content">
                <span className="goal-detail-note-text">{entry.note}</span>
                {entry.completed_at && (
                  <time className="small" dateTime={entry.completed_at}>
                    {formatDateTime(entry.completed_at)}
                  </time>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function EditGoalDialog({
  goal,
  open,
  onOpenChange,
  csrfTokenValue,
  hasCsrfToken,
  onUpdated,
}: {
  goal: Goal
  open: boolean
  onOpenChange: (open: boolean) => void
  csrfTokenValue: string | undefined
  hasCsrfToken: boolean
  onUpdated: (detail: GoalDetailResponse) => Promise<void>
}) {
  const [formError, setFormError] = useState<string>()
  const form = useForm<UpdateGoalFormValues>({
    resolver: zodResolver(updateGoalSchema),
    values: {
      title: goal.title,
      description: goal.description,
    },
  })

  const updateMutation = useMutation({
    mutationFn: (values: UpdateGoalFormValues) =>
      updateGoal(goal.id, values, () => csrfTokenValue),
    onSuccess: async (detail) => {
      setFormError(undefined)
      onOpenChange(false)
      toast.success('Goal updated', {
        description: 'Goal updated successfully.',
      })
      await onUpdated(detail)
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

  const disabled = updateMutation.isPending || !hasCsrfToken

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen)

        if (!nextOpen) {
          form.reset()
          setFormError(undefined)
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Goal</DialogTitle>
        </DialogHeader>

        <form
          id="edit-goal-form"
          onSubmit={form.handleSubmit((values) => {
            if (hasCsrfToken) {
              updateMutation.mutate(values)
            }
          })}
          noValidate
        >
          <FieldGroup>
            <Field data-invalid={Boolean(form.formState.errors.title)}>
              <FieldLabel htmlFor="edit-goal-title">Goal Title</FieldLabel>
              <Input
                id="edit-goal-title"
                type="text"
                placeholder="e.g., Learn Spanish, Do 100 Pushups"
                aria-invalid={Boolean(form.formState.errors.title)}
                autoFocus
                {...form.register('title')}
              />
              <FieldError errors={[form.formState.errors.title]} />
            </Field>

            <Field data-invalid={Boolean(form.formState.errors.description)}>
              <FieldLabel htmlFor="edit-goal-description">
                Description
              </FieldLabel>
              <Textarea
                id="edit-goal-description"
                placeholder="What do you want to achieve?"
                rows={4}
                aria-invalid={Boolean(form.formState.errors.description)}
                {...form.register('description')}
              />
              <FieldError errors={[form.formState.errors.description]} />
            </Field>

            {formError && (
              <p className="field-error" role="alert">
                {formError}
              </p>
            )}
          </FieldGroup>
        </form>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" form="edit-goal-form" disabled={disabled}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteGoalDialog({
  goal,
  open,
  onOpenChange,
  disabled,
  isPending,
  onDelete,
}: {
  goal: Goal
  open: boolean
  onOpenChange: (open: boolean) => void
  disabled: boolean
  isPending: boolean
  onDelete: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Goal</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete &quot;{goal.title}&quot;? This
            action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={disabled}
            onClick={(event) => {
              event.preventDefault()
              onDelete()
            }}
          >
            {isPending ? 'Deleting...' : 'Delete Goal'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function GoalEntryDialog({
  goal,
  entry,
  open,
  onOpenChange,
  csrfTokenValue,
  hasCsrfToken,
  uncompletePending,
  onUpdated,
  onUncomplete,
}: {
  goal: Goal
  entry: GoalEntry | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  csrfTokenValue: string | undefined
  hasCsrfToken: boolean
  uncompletePending: boolean
  onUpdated: (detail: GoalDetailResponse) => Promise<void>
  onUncomplete: (step: number) => void
}) {
  const [formError, setFormError] = useState<string>()
  const form = useForm<UpdateGoalEntryFormValues>({
    resolver: zodResolver(updateGoalEntrySchema),
    values: {
      note: entry?.note ?? '',
      completed_at: entry?.completed_at
        ? new Date(entry.completed_at)
        : new Date(),
    },
  })
  const completedAtValue = useWatch({
    control: form.control,
    name: 'completed_at',
  })

  const updateMutation = useMutation({
    mutationFn: (values: UpdateGoalEntryFormValues) => {
      if (!entry) {
        throw new Error('Entry is missing.')
      }

      return updateGoalEntry(
        goal.id,
        entry.step,
        {
          note: values.note,
          completed_at: values.completed_at.toISOString(),
        },
        () => csrfTokenValue,
      )
    },
    onSuccess: async (detail) => {
      setFormError(undefined)
      onOpenChange(false)
      toast.success('Entry updated', {
        description: 'Entry details saved.',
      })
      await onUpdated(detail)
    },
    onError: async (error) => {
      const hasFieldErrors = applyProblemFieldErrors(error, form.setError)

      if (hasFieldErrors) {
        setFormError(undefined)
        return
      }

      setFormError(formActionErrorMessage(error))
    },
  })

  const canUncomplete = Boolean(
    entry && entry.step === latestCompletedStep(goal),
  )
  const disabled = updateMutation.isPending || !hasCsrfToken

  if (!entry) {
    return null
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen)

        if (!nextOpen) {
          form.reset()
          setFormError(undefined)
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Step {entry.step}</DialogTitle>
          <DialogDescription>Edit your entry details</DialogDescription>
        </DialogHeader>

        <form
          id="edit-entry-form"
          onSubmit={form.handleSubmit((values) => {
            if (hasCsrfToken) {
              updateMutation.mutate(values)
            }
          })}
          noValidate
        >
          <FieldGroup>
            <Field data-invalid={Boolean(form.formState.errors.completed_at)}>
              <FieldLabel htmlFor="entry-completed-at">Completed At</FieldLabel>
              <TemporalInput
                id="entry-completed-at"
                type="date"
                required
                value={format(completedAtValue, 'yyyy-MM-dd')}
                aria-invalid={Boolean(form.formState.errors.completed_at)}
                onChange={(event) => {
                  if (event.target.value) {
                    form.setValue(
                      'completed_at',
                      new Date(`${event.target.value}T00:00:00`),
                      { shouldDirty: true, shouldValidate: true },
                    )
                  }
                }}
              />
              <FieldError errors={[form.formState.errors.completed_at]} />
            </Field>

            <Field data-invalid={Boolean(form.formState.errors.note)}>
              <FieldLabel htmlFor="entry-note">Notes</FieldLabel>
              <Textarea
                id="entry-note"
                placeholder="What did you accomplish?"
                rows={4}
                aria-invalid={Boolean(form.formState.errors.note)}
                autoFocus
                {...form.register('note')}
              />
              <FieldError errors={[form.formState.errors.note]} />
            </Field>

            {formError && (
              <p className="field-error" role="alert">
                {formError}
              </p>
            )}
          </FieldGroup>
        </form>

        <DialogFooter className="sm:justify-between">
          <div>
            {canUncomplete && (
              <UncompleteEntryDialog
                disabled={!hasCsrfToken || uncompletePending}
                isPending={uncompletePending}
                onConfirm={() => onUncomplete(entry.step)}
              />
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" form="edit-entry-form" disabled={disabled}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function UncompleteEntryDialog({
  disabled,
  isPending,
  onConfirm,
}: {
  disabled: boolean
  isPending: boolean
  onConfirm: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled}>
          {isPending ? 'Uncompleting...' : 'Uncomplete'}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Uncomplete Step</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to uncomplete this step?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={disabled}
            onClick={(event) => {
              event.preventDefault()
              onConfirm()
            }}
          >
            {isPending ? 'Uncompleting...' : 'Uncomplete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function GoalDetailSkeleton() {
  return (
    <GoalDetailFrame>
      <header className="head">
        <div>
          <h1>
            <span className="detail-sk-title">
              <Skeleton />
            </span>
          </h1>
          <div className="small">
            <span className="detail-sk-description">
              <Skeleton />
            </span>
          </div>
        </div>
      </header>
      <div className="lead goal-detail-lead">
        <div className="goal-detail-progress-heading">
          <span className="label">Progress</span>
          <span className="detail-sk-figure">
            <Skeleton />
          </span>
        </div>
        <Skeleton />
        <section className="goal-detail-steps">
          <h2 className="label">Steps</h2>
          <div className="goal-detail-step-grid">
            {goalStepValues().map((step) => (
              <div key={step} className="goal-detail-step-placeholder">
                <Skeleton />
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="sec">
        <div className="sec-head">
          <span>
            <h2 className="label">Details</h2>
          </span>
        </div>
        <div className="blk">
          <dl className="facts">
            <dt>Goal Title</dt>
            <dd>
              <span className="detail-sk-row">
                <Skeleton />
              </span>
            </dd>
            <dt>Description</dt>
            <dd>
              <span className="detail-sk-row">
                <Skeleton />
              </span>
            </dd>
          </dl>
        </div>
      </section>
    </GoalDetailFrame>
  )
}

function GoalNotFoundState() {
  return (
    <GoalDetailFrame>
      <header className="head">
        <div>
          <h1>Goal not found</h1>
        </div>
      </header>
      <div className="blk detail-error">
        <EmptyState
          icon={<TriangleAlertIcon />}
          title="The requested goal was not found."
        >
          <Button asChild>
            <WarmLink href={frontendPaths.appGoals}>
              <MoveLeftIcon data-icon="inline-start" />
              Back to Goals
            </WarmLink>
          </Button>
        </EmptyState>
      </div>
    </GoalDetailFrame>
  )
}

function stepCellLabel(
  step: number,
  completed: boolean,
  isNext: boolean,
  isLocked: boolean,
) {
  if (completed) {
    return `Step ${step} completed. Open entry details.`
  }

  if (isNext) {
    return `Complete step ${step}.`
  }

  if (isLocked) {
    return `Step ${step} locked.`
  }

  return `Step ${step}.`
}

function isStaleStepError(error: unknown) {
  return staleStepCodes.some((code) => hasProblemCode(error, code))
}

function formatDateTime(value: string) {
  return format(new Date(value), "MMM d, yyyy 'at' h:mm a")
}
