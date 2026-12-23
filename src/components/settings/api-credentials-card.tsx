'use client'
import { SettingsFloat } from './settings-float'
import {
  Plus,
  Search,
  X,
  RotateCw,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Ellipsis,
  Pencil,
  Ban,
  KeyRound,
  Copy,
  TriangleAlert,
} from 'lucide-react'
import { State } from '@/components/ui/state'
import { Select } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { SettingsRow } from './settings-row'
import { Day } from './day'
import { formatFullDateTime } from '@/lib/format-date'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { TemporalInput } from '@/components/ui/temporal-input'
import {
  accountQueryKeys,
  apiKeysQueryOptions,
  createAPIKey,
  revokeAPIKey,
  updateAPIKey,
} from '@/lib/api/account'
import { problemFieldErrors, problemMessage } from '@/lib/api/problem'
import type {
  APIKey,
  APIKeyAction,
  APIKeyListAvailability,
  APIKeyListResponse,
  APIKeySort,
  CreateAPIKeyResponse,
} from '@/lib/api/types'
import { siteConfig } from '@/config/site'
import {
  applyProblemFieldErrors,
  formActionErrorMessage,
} from '@/lib/forms/problem'
import { apiKeyFormSchema } from '@/lib/forms/schema'

import {
  apiCredentialsViewState,
  apiCredentialsViewURL,
  hasAPIKeyFilters,
  isAPIKeyViewChanged,
  type APICredentialsViewState,
} from './api-credentials-view-utils'
import { RecentAuthGate } from './recent-auth-gate'
import { isRecentAuthRequired } from './settings-utils'
import { useFocusBack } from './use-focus-back'

type APIKeyFormValues = z.infer<typeof apiKeyFormSchema>

type APICredentialsCardProps = {
  userId: string | undefined
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  recentAuthVerified: boolean
  requestRecentAuth: (retry: () => void) => void
}

const apiKeyActionOrder: APIKeyAction[] = [
  'account:read',
  'billing_subscription:read',
  'goals:read',
  'goals:write',
]

const permissionResources: Array<{
  id: string
  label: string
  description: string
  read: APIKeyAction
  /** Includes read: the API lets a key that changes goals read them too. */
  write?: APIKeyAction
}> = [
  {
    id: 'account',
    label: 'Account',
    description: 'Profile and account metadata',
    read: 'account:read',
  },
  {
    id: 'billing',
    label: 'Billing',
    description: 'Subscription and plan status',
    read: 'billing_subscription:read',
  },
  {
    id: 'goals',
    label: 'Goals',
    description: 'Goals and progress data',
    read: 'goals:read',
    write: 'goals:write',
  },
]

const apiKeysAbout = `For scripts and agents that use ${siteConfig.name} as you. Keep them out of browsers.`

export function APICredentialsCard({
  userId,
  csrfToken,
  hasCsrfToken,
  recentAuthVerified,
  requestRecentAuth,
}: APICredentialsCardProps) {
  const confirmRecentAuth = () => requestRecentAuth(() => undefined)

  if (!recentAuthVerified) {
    return (
      <SettingsRow id="api" title="API keys" description={apiKeysAbout} wide>
        <div className="how">
          <RecentAuthGate
            description="Confirm your identity before viewing or managing API keys."
            onConfirm={confirmRecentAuth}
          />
        </div>
      </SettingsRow>
    )
  }

  return (
    <APICredentialsManager
      userId={userId}
      csrfToken={csrfToken}
      hasCsrfToken={hasCsrfToken}
      requestRecentAuth={requestRecentAuth}
    />
  )
}

function APICredentialsManager({
  userId,
  csrfToken,
  hasCsrfToken,
  requestRecentAuth,
}: Omit<APICredentialsCardProps, 'recentAuthVerified'>) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [createOpen, setCreateOpen] = useState(false)
  const [opener, focusOpener] = useFocusBack()
  const [editKey, setEditKey] = useState<APIKey>()
  const [revokeKey, setRevokeKey] = useState<APIKey>()
  const [createdSecret, setCreatedSecret] = useState<CreateAPIKeyResponse>()
  const view = apiCredentialsViewState(searchParams)
  const [searchDraft, setSearchDraft] = useState({
    source: view.search,
    value: view.search,
  })
  const search =
    searchDraft.source === view.search ? searchDraft.value : view.search
  const apiKeysQuery = useQuery(
    apiKeysQueryOptions(userId, {
      availability: view.availability,
      search: view.search,
      sort: view.sort,
      direction: view.direction,
      limit: view.pageSize,
      cursor: view.cursor,
    }),
  )
  const keys = apiKeysQuery.data?.items ?? []
  // A handful of keys is read at a glance; finding and ordering are for more
  // than that. Once shown they stay, so narrowing the list never takes away
  // the field being typed in.
  const [tools, setTools] = useState(false)
  if (
    !tools &&
    (isAPIKeyViewChanged(view) || (apiKeysQuery.data?.total_count ?? 0) > 10)
  )
    setTools(true)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (search.trim() === view.search) {
        return
      }
      replaceView({ search: search.trim().slice(0, 120), cursor: '' })
    }, 250)

    return () => window.clearTimeout(timeout)
    // replaceView intentionally uses the latest URL state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, view.search])

  function replaceView(
    updates: Partial<APICredentialsViewState>,
    historyMode: 'replace' | 'push' = 'replace',
  ) {
    const url = apiCredentialsViewURL(pathname, searchParams, updates)
    if (historyMode === 'push') {
      window.history.pushState(null, '', url)
    } else {
      window.history.replaceState(null, '', url)
    }
  }

  return (
    <SettingsRow
      id="api"
      title="API keys"
      description={apiKeysAbout}
      wide
      actions={
        <Button
          type="button"
          variant="secondary"
          disabled={!hasCsrfToken}
          onClick={(event) => {
            opener.current = event.currentTarget
            setCreateOpen(true)
          }}
        >
          <Plus aria-hidden="true" />
          Create API key
        </Button>
      }
    >
      <div className="how">
        {apiKeysQuery.isPending && !apiKeysQuery.data ? (
          <APIKeysSkeleton />
        ) : apiKeysQuery.isError && !apiKeysQuery.data ? (
          <APIKeysErrorState
            error={apiKeysQuery.error}
            isFetching={apiKeysQuery.isFetching}
            onRetry={() => void apiKeysQuery.refetch()}
            requestRecentAuth={() => {
              requestRecentAuth(() => {
                void apiKeysQuery.refetch()
              })
            }}
          />
        ) : (
          <APIKeysTableSection
            keys={keys}
            tools={tools}
            view={view}
            search={search}
            response={apiKeysQuery.data}
            isFetching={apiKeysQuery.isFetching}
            refreshFailed={apiKeysQuery.isError}
            onSearchChange={(value) => {
              setSearchDraft({ source: view.search, value })
            }}
            onViewChange={replaceView}
            onRetry={() => {
              void apiKeysQuery.refetch()
            }}
            onEdit={(apiKey, menu) => {
              opener.current = menu
              setEditKey(apiKey)
            }}
            onRevoke={(apiKey, menu) => {
              opener.current = menu
              setRevokeKey(apiKey)
            }}
          />
        )}
      </div>

      <APIKeyFormDialog
        mode="create"
        onCloseAutoFocus={focusOpener}
        userId={userId}
        open={createOpen}
        csrfToken={csrfToken}
        hasCsrfToken={hasCsrfToken}
        requestRecentAuth={requestRecentAuth}
        onCreated={setCreatedSecret}
        onOpenChange={setCreateOpen}
      />

      <APIKeyFormDialog
        mode="edit"
        onCloseAutoFocus={focusOpener}
        userId={userId}
        apiKey={editKey}
        open={Boolean(editKey)}
        csrfToken={csrfToken}
        hasCsrfToken={hasCsrfToken}
        requestRecentAuth={requestRecentAuth}
        onOpenChange={(open) => {
          if (!open) {
            setEditKey(undefined)
          }
        }}
      />

      <RevokeAPIKeyDialog
        onCloseAutoFocus={focusOpener}
        apiKey={revokeKey}
        userId={userId}
        csrfToken={csrfToken}
        hasCsrfToken={hasCsrfToken}
        requestRecentAuth={requestRecentAuth}
        onOpenChange={(open) => {
          if (!open) {
            setRevokeKey(undefined)
          }
        }}
      />

      <CreatedAPIKeySecretDialog
        onCloseAutoFocus={focusOpener}
        result={createdSecret}
        onClose={() => setCreatedSecret(undefined)}
      />
    </SettingsRow>
  )
}

function APIKeysSkeleton() {
  return (
    <div className="loading-api" aria-label="Loading API keys">
      {[0, 1].map((item) => (
        <span className="sk" key={item}>
          <Skeleton />
        </span>
      ))}
    </div>
  )
}

function APIKeysErrorState({
  error,
  isFetching,
  onRetry,
  requestRecentAuth,
}: {
  error: unknown
  isFetching: boolean
  onRetry: () => void
  requestRecentAuth: () => void
}) {
  if (isRecentAuthRequired(error)) {
    return (
      <RecentAuthGate
        description="Managing API keys needs a recent sign-in."
        onConfirm={requestRecentAuth}
      />
    )
  }

  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>API keys could not load</AlertTitle>
      <AlertDescription>{problemMessage(error)}</AlertDescription>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isFetching}
        onClick={onRetry}
      >
        <RotateCw aria-hidden="true" />
        {isFetching ? 'Trying...' : 'Try again'}
      </Button>
    </Alert>
  )
}

const apiKeySorts: Array<{
  sort: APIKeySort
  label: string
  direction: 'asc' | 'desc'
}> = [
  { sort: 'created_at', label: 'Sort by created', direction: 'desc' },
  { sort: 'name', label: 'Sort by name', direction: 'asc' },
  { sort: 'last_used_at', label: 'Sort by last used', direction: 'desc' },
  { sort: 'expires_at', label: 'Sort by expiry', direction: 'asc' },
]

function APIKeysTableSection({
  keys,
  tools,
  view,
  search,
  response,
  isFetching,
  refreshFailed,
  onSearchChange,
  onViewChange,
  onRetry,
  onEdit,
  onRevoke,
}: {
  keys: APIKey[]
  /** Whether finding and ordering keys is offered. */
  tools: boolean
  view: APICredentialsViewState
  search: string
  response: APIKeyListResponse | undefined
  isFetching: boolean
  refreshFailed: boolean
  onSearchChange: (value: string) => void
  onViewChange: (
    updates: Partial<APICredentialsViewState>,
    historyMode?: 'replace' | 'push',
  ) => void
  onRetry: () => void
  /** `menu` is the button the window gives the focus back to. */
  onEdit: (apiKey: APIKey, menu: HTMLButtonElement | null) => void
  onRevoke: (apiKey: APIKey, menu: HTMLButtonElement | null) => void
}) {
  const total = response?.total_count ?? 0
  const start = response?.page_start ?? 0
  const activeOnly = view.availability === 'active'
  const paged = Boolean(response?.previous_cursor || response?.next_cursor)
  const nextDirection = view.direction === 'asc' ? 'desc' : 'asc'
  return (
    <div className="how api-keys">
      {tools && (
        <div className="toolbar">
          <div className="search">
            <Search aria-hidden="true" />
            <Input
              value={search}
              maxLength={120}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search API keys"
              aria-label="Search API keys"
            />
            {search ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Clear key search"
                onClick={() => onSearchChange('')}
              >
                <X aria-hidden="true" />
              </Button>
            ) : null}
          </div>

          <label className="sr-only" htmlFor="api-key-availability">
            Credential availability
          </label>
          <Select
            id="api-key-availability"
            value={view.availability}
            disabled={isFetching}
            onChange={(event) =>
              onViewChange({
                availability: event.target.value as APIKeyListAvailability,
                cursor: '',
              })
            }
            auto
          >
            <option value="active">Active</option>
            <option value="not_yet_valid">Not active yet</option>
            <option value="expired">Expired</option>
            <option value="suspended">Suspended</option>
            <option value="revoked">Revoked</option>
            <option value="all">All availability</option>
          </Select>

          <div className="api-key-sort">
            <label className="sr-only" htmlFor="api-key-sort">
              Sort API keys
            </label>
            <Select
              id="api-key-sort"
              value={view.sort}
              disabled={isFetching}
              onChange={(event) => {
                const next = apiKeySorts.find(
                  ({ sort }) => sort === event.target.value,
                )
                if (next)
                  onViewChange({
                    sort: next.sort,
                    direction: next.direction,
                    cursor: '',
                  })
              }}
              auto
            >
              {apiKeySorts.map(({ sort, label }) => (
                <option key={sort} value={sort}>
                  {label}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isFetching}
              aria-label={`Sorted ${view.direction}ending, switch to ${nextDirection}ending`}
              title={view.direction === 'asc' ? 'Ascending' : 'Descending'}
              onClick={() =>
                onViewChange({ direction: nextDirection, cursor: '' })
              }
            >
              {view.direction === 'asc' ? (
                <ArrowUp aria-hidden="true" />
              ) : (
                <ArrowDown aria-hidden="true" />
              )}
            </Button>
          </div>

          {isAPIKeyViewChanged(view) ? (
            <Button
              type="button"
              variant="ghost"
              disabled={isFetching}
              onClick={() => {
                onSearchChange('')
                onViewChange({
                  search: '',
                  availability: 'active',
                  sort: 'created_at',
                  direction: 'desc',
                  cursor: '',
                })
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>
      )}

      {refreshFailed && response ? (
        <Alert>
          <AlertTitle>Showing saved keys</AlertTitle>
          <AlertDescription>
            The latest refresh failed. Your existing results remain available.
          </AlertDescription>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={onRetry}
          >
            <RotateCw aria-hidden="true" />
            Try again
          </Button>
        </Alert>
      ) : null}

      {keys.length === 0 ? (
        <APIKeysEmptyState view={view} />
      ) : (
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {keys.map((apiKey) => (
              <APIKeyTableRow
                key={apiKey.id}
                apiKey={apiKey}
                onEdit={(menu) => onEdit(apiKey, menu)}
                onRevoke={(menu) => onRevoke(apiKey, menu)}
              />
            ))}
          </TableBody>
        </Table>
      )}

      <div className="foot">
        {keys.length > 0 && (
          <span>
            {total > keys.length
              ? `${start + 1}–${start + keys.length} of ${total.toLocaleString()}`
              : `${total.toLocaleString()} ${activeOnly ? 'active ' : ''}${total === 1 ? 'key' : 'keys'}`}
            {isFetching ? ' · Updating...' : ''}
          </span>
        )}
        <div className="acts">
          {(paged || view.pageSize !== 25) && (
            <>
              <label htmlFor="api-key-page-size" className="sr-only">
                API keys per page
              </label>
              <Select
                id="api-key-page-size"
                value={view.pageSize}
                disabled={isFetching}
                onChange={(event) =>
                  onViewChange({
                    pageSize: Number(
                      event.target.value,
                    ) as APICredentialsViewState['pageSize'],
                    cursor: '',
                  })
                }
                auto
              >
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </Select>
            </>
          )}
          {paged && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isFetching || !response?.previous_cursor}
                onClick={() =>
                  onViewChange(
                    { cursor: response?.previous_cursor ?? '' },
                    'push',
                  )
                }
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isFetching || !response?.next_cursor}
                onClick={() =>
                  onViewChange({ cursor: response?.next_cursor ?? '' }, 'push')
                }
              >
                Next
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onViewChange({
                availability: activeOnly ? 'all' : 'active',
                cursor: '',
              })
            }
          >
            {activeOnly ? 'Show revoked and expired' : 'Show active only'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function APIKeysEmptyState({ view }: { view: APICredentialsViewState }) {
  // every key and none found is an empty account, not a narrow filter
  const filtered =
    Boolean(view.search) ||
    (hasAPIKeyFilters(view) && view.availability !== 'all')
  return (
    <EmptyState
      icon={
        filtered ? (
          <Search aria-hidden="true" />
        ) : (
          <KeyRound aria-hidden="true" />
        )
      }
      title={
        filtered
          ? 'No API keys match this view'
          : view.availability === 'all'
            ? 'No API keys yet'
            : 'No active API keys'
      }
      description={
        filtered
          ? 'Adjust or clear the filters to see more keys.'
          : `Create one for a script or an agent to use ${siteConfig.name} with.`
      }
    />
  )
}

/** One key on two lines: what it is called and starts with, what it can do, and when it was last used. */
function APIKeyTableRow({
  apiKey,
  onEdit,
  onRevoke,
}: {
  apiKey: APIKey
  onEdit: (menu: HTMLButtonElement | null) => void
  onRevoke: (menu: HTMLButtonElement | null) => void
}) {
  const active = apiKey.availability === 'active'
  return (
    <TableRow data-off={!active || undefined}>
      <TableCell>
        <div className="k-title">
          <Tooltip>
            <TooltipTrigger asChild>
              <b tabIndex={0}>{apiKey.name}</b>
            </TooltipTrigger>
            <TooltipContent>
              {apiKey.name}, created {formatFullDateTime(apiKey.created_at)}
            </TooltipContent>
          </Tooltip>
          {/* every key here is active unless it says otherwise */}
          {!active && <APIKeyStatusChip status={apiKey.availability} />}
        </div>
        <APIKeyPrefix apiKey={apiKey} />
      </TableCell>
      <TableCell data-c="can">
        <APIKeyAccess actions={apiKey.actions} />
      </TableCell>
      <TableCell data-c="used">
        {apiKey.last_used_at ? (
          <Day value={apiKey.last_used_at} />
        ) : (
          <span>Never</span>
        )}
        {apiKey.expires_at && apiKey.status === 'active' && (
          <span className="k-expiry">
            {apiKey.availability === 'expired' ? 'Expired' : 'Expires'}{' '}
            <Day value={apiKey.expires_at} />
          </span>
        )}
        {/* a phone has no pointer to rest on the name for this */}
        <span className="k-created">
          Created <Day value={apiKey.created_at} />
        </span>
      </TableCell>
      <TableCell data-c="acts">
        <APIKeyActions apiKey={apiKey} onEdit={onEdit} onRevoke={onRevoke} />
      </TableCell>
    </TableRow>
  )
}

function APIKeyStatusChip({ status }: { status: string }) {
  const presentation: Record<string, { kind: string; label: string }> = {
    active: { kind: 'active', label: 'Active' },
    not_yet_valid: { kind: 'queued', label: 'Not active yet' },
    expired: { kind: 'expired', label: 'Expired' },
    suspended: { kind: 'paused', label: 'Suspended' },
    revoked: { kind: 'revoked', label: 'Revoked' },
  }
  const item = presentation[status] ?? { kind: status, label: status }
  return (
    <State
      kind={item.kind}
      label={item.label}
      standing={
        status === 'active' || status === 'expired' || status === 'revoked'
      }
    />
  )
}

function APIKeyActions({
  apiKey,
  onEdit,
  onRevoke,
}: {
  apiKey: APIKey
  onEdit: (menu: HTMLButtonElement | null) => void
  onRevoke: (menu: HTMLButtonElement | null) => void
}) {
  const menu = useRef<HTMLButtonElement>(null)
  if (apiKey.status !== 'active') {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={menu}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${apiKey.name}`}
        >
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onEdit(menu.current)}>
          <Pencil aria-hidden="true" />
          Edit API key
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => onRevoke(menu.current)}
        >
          <Ban aria-hidden="true" />
          Revoke key
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function APIKeyPrefix({ apiKey }: { apiKey: APIKey }) {
  const prefix = apiKey.key_prefix || apiKey.key_id

  return (
    <code className="api-key-prefix" title={prefix}>
      {prefix}…
    </code>
  )
}

/** What a key can do, on two lines: what it reads and what it changes. What it changes it also reads. */
function APIKeyAccess({ actions }: { actions: APIKeyAction[] }) {
  const changes = permissionResources.filter(
    ({ write }) => write && actions.includes(write),
  )
  const reads = permissionResources.filter(
    (resource) => actions.includes(resource.read) || changes.includes(resource),
  )
  if (!reads.length) return <span className="small">No permissions</span>
  const lines = [
    ['Read', reads],
    ['Change', changes],
  ] as const
  return (
    <dl className="k-access">
      {lines.map(
        ([label, resources]) =>
          resources.length > 0 && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {resources
                  .map(({ label: name }, index) =>
                    index ? name.toLowerCase() : name,
                  )
                  .join(', ')}
              </dd>
            </div>
          ),
      )}
    </dl>
  )
}

/** What a new key may do: a tick to read and a tick to change, for each part of the product. */
function PermissionMatrix({
  actions,
  labelId,
  onChange,
}: {
  actions: APIKeyAction[]
  labelId: string
  onChange: (actions: APIKeyAction[]) => void
}) {
  const selected = normalizeAPIKeyActions(actions)
  return (
    <div className="perm" role="group" aria-labelledby={labelId}>
      <div className="perm-row perm-head" aria-hidden="true">
        <span />
        <span>Read</span>
        <span>Change</span>
      </div>
      {permissionResources.map((resource) => (
        <div
          className="perm-row"
          role="group"
          aria-label={resource.label}
          key={resource.id}
        >
          <span className="perm-name">
            {resource.label}
            <span className="small">{resource.description}</span>
          </span>
          {(['read', 'write'] as const).map((kind) => {
            const action = resource[kind]
            return action ? (
              <label key={kind}>
                <Checkbox
                  aria-label={`${resource.label} ${kind === 'read' ? 'read' : 'change'}`}
                  checked={selected.includes(action)}
                  onCheckedChange={(on) =>
                    onChange(
                      normalizePermissionSelection(
                        on
                          ? [...selected, action]
                          : selected.filter((item) => item !== action),
                        selected,
                      ),
                    )
                  }
                />
              </label>
            ) : (
              <span key={kind} />
            )
          })}
        </div>
      ))}
    </div>
  )
}

function APIKeyFormDialog({
  mode,
  userId,
  apiKey,
  open,
  csrfToken,
  hasCsrfToken,
  requestRecentAuth,
  onCreated,
  onOpenChange,
  onCloseAutoFocus,
}: {
  mode: 'create' | 'edit'
  userId: string | undefined
  apiKey?: APIKey
  open: boolean
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  requestRecentAuth: (retry: () => void) => void
  onCreated?: (result: CreateAPIKeyResponse) => void
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string>()
  const form = useForm<APIKeyFormValues>({
    resolver: zodResolver(apiKeyFormSchema),
    defaultValues: apiKeyFormDefaults(apiKey),
  })
  const selectedActions = useWatch({
    control: form.control,
    name: 'actions',
  })
  const isCreate = mode === 'create'
  // a start date and allowed addresses are rare, so they wait to be asked
  // for, unless the key has them or the server refuses one of them
  const [asked, setAsked] = useState(false)
  const more =
    asked || Boolean(apiKey?.not_before || apiKey?.ip_allowlist?.length)

  useEffect(() => {
    if (open) {
      form.reset(apiKeyFormDefaults(apiKey))
    }
  }, [apiKey, form, open])

  function showFieldErrors(error: unknown) {
    const fields = problemFieldErrors(error)
    if (fields?.not_before || fields?.ip_allowlist) setAsked(true)

    return applyProblemFieldErrors(error, form.setError)
  }

  function close() {
    setFormError(undefined)
    setAsked(false)
    onOpenChange(false)
  }

  const createMutation = useMutation({
    mutationFn: (values: APIKeyFormValues) =>
      createAPIKey(createAPIKeyPayload(values), csrfToken),
    onSuccess: async (result) => {
      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: accountQueryKeys.apiKeys(userId),
        })
      }
      form.reset(apiKeyFormDefaults())
      close()
      onCreated?.(result)
      toast.success('API key created', {
        description: 'Copy it before you close the window.',
      })
    },
    onError: (error, values) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => createMutation.mutate(values))
        return
      }

      const hasFieldErrors = showFieldErrors(error)

      if (hasFieldErrors) {
        setFormError(undefined)
        return
      }

      setFormError(formActionErrorMessage(error))
    },
  })

  const updateMutation = useMutation({
    mutationFn: (values: APIKeyFormValues) =>
      updateAPIKey(apiKey?.id ?? '', updateAPIKeyPayload(values), csrfToken),
    onSuccess: async () => {
      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: accountQueryKeys.apiKeys(userId),
        })
      }
      close()
      toast.success('API key updated')
    },
    onError: (error, values) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => updateMutation.mutate(values))
        return
      }

      const hasFieldErrors = showFieldErrors(error)

      if (hasFieldErrors) {
        setFormError(undefined)
        return
      }

      setFormError(formActionErrorMessage(error))
    },
  })

  const pending = createMutation.isPending || updateMutation.isPending

  function handleDialogOpenChange(nextOpen: boolean) {
    if (pending && !nextOpen) return
    if (nextOpen) onOpenChange(true)
    else close()
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SettingsFloat>
          <DialogHeader>
            <DialogTitle>
              {isCreate ? 'Create API key' : 'Edit API key'}
            </DialogTitle>
            <DialogDescription>
              {isCreate
                ? 'You will see the key once, right after you create it.'
                : 'Changes apply the next time the key is used.'}
            </DialogDescription>
          </DialogHeader>

          <form
            id={`api-key-${mode}-form`}
            onSubmit={form.handleSubmit((values) => {
              if (!hasCsrfToken || pending) {
                return
              }

              if (isCreate) {
                createMutation.mutate(values)
                return
              }

              updateMutation.mutate(values)
            })}
            noValidate
          >
            <FieldGroup>
              <Field data-invalid={Boolean(form.formState.errors.name)}>
                <FieldLabel htmlFor={`api-key-${mode}-name`}>Name</FieldLabel>
                <Input
                  id={`api-key-${mode}-name`}
                  placeholder="What will use it, like “Laptop agent”"
                  autoComplete="off"
                  aria-invalid={Boolean(form.formState.errors.name)}
                  {...form.register('name')}
                />
                <FieldError errors={[form.formState.errors.name]} />
              </Field>

              {isCreate ? (
                <div className="perm-field">
                  <Field data-invalid={Boolean(form.formState.errors.actions)}>
                    <FieldLabel id={`api-key-${mode}-permissions`}>
                      Access
                    </FieldLabel>
                    <PermissionMatrix
                      actions={selectedActions}
                      labelId={`api-key-${mode}-permissions`}
                      onChange={(nextActions) => {
                        form.setValue('actions', nextActions, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }}
                    />
                    <FieldError errors={[form.formState.errors.actions]} />
                  </Field>
                </div>
              ) : (
                <Field>
                  <FieldLabel>Access</FieldLabel>
                  <APIKeyAccess actions={apiKey?.actions ?? []} />
                  <FieldDescription>
                    This cannot be changed. For other access, create a new key.
                  </FieldDescription>
                </Field>
              )}

              <Field data-invalid={Boolean(form.formState.errors.expires_at)}>
                <FieldLabel htmlFor={`api-key-${mode}-expires-at`}>
                  Expires
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="expires_at"
                  render={({ field }) => (
                    <TemporalInput
                      {...field}
                      id={`api-key-${mode}-expires-at`}
                      type="datetime-local"
                      value={field.value ?? ''}
                      aria-invalid={Boolean(form.formState.errors.expires_at)}
                    />
                  )}
                />
                <FieldDescription>
                  Leave empty for no expiration.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.expires_at]} />
              </Field>

              {more ? (
                <>
                  <Field
                    data-invalid={Boolean(form.formState.errors.not_before)}
                  >
                    <FieldLabel htmlFor={`api-key-${mode}-not-before`}>
                      Valid from
                    </FieldLabel>
                    <Controller
                      control={form.control}
                      name="not_before"
                      render={({ field }) => (
                        <TemporalInput
                          {...field}
                          id={`api-key-${mode}-not-before`}
                          type="datetime-local"
                          value={field.value ?? ''}
                          aria-invalid={Boolean(
                            form.formState.errors.not_before,
                          )}
                        />
                      )}
                    />
                    <FieldDescription>
                      Leave empty to allow immediately.
                    </FieldDescription>
                    <FieldError errors={[form.formState.errors.not_before]} />
                  </Field>

                  <Field
                    data-invalid={Boolean(form.formState.errors.ip_allowlist)}
                  >
                    <FieldLabel htmlFor={`api-key-${mode}-ip-allowlist`}>
                      IP allowlist
                    </FieldLabel>
                    <Textarea
                      id={`api-key-${mode}-ip-allowlist`}
                      placeholder={'203.0.113.0/24\n2001:db8::1/128'}
                      aria-invalid={Boolean(form.formState.errors.ip_allowlist)}
                      {...form.register('ip_allowlist')}
                    />
                    <FieldDescription>
                      Optional CIDR values separated by new lines or commas.
                      Leave empty for no IP restriction.
                    </FieldDescription>
                    <FieldError errors={[form.formState.errors.ip_allowlist]} />
                  </Field>
                </>
              ) : (
                <div className="more-options">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setAsked(true)}
                  >
                    <ChevronDown aria-hidden="true" />
                    More options
                  </Button>
                </div>
              )}

              <FieldError>{formError}</FieldError>
            </FieldGroup>
          </form>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => handleDialogOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={`api-key-${mode}-form`}
              disabled={!hasCsrfToken || pending}
            >
              {pending
                ? isCreate
                  ? 'Creating...'
                  : 'Saving...'
                : isCreate
                  ? 'Create API key'
                  : 'Save changes'}
            </Button>
          </DialogFooter>
        </SettingsFloat>
      </DialogContent>
    </Dialog>
  )
}

function RevokeAPIKeyDialog({
  apiKey,
  userId,
  csrfToken,
  hasCsrfToken,
  requestRecentAuth,
  onOpenChange,
  onCloseAutoFocus,
}: {
  apiKey?: APIKey
  userId: string | undefined
  csrfToken: () => string | null | undefined
  hasCsrfToken: boolean
  requestRecentAuth: (retry: () => void) => void
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (id: string) => revokeAPIKey(id, csrfToken),
    onSuccess: async () => {
      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: accountQueryKeys.apiKeys(userId),
        })
      }
      onOpenChange(false)
      toast.success('API key revoked')
    },
    onError: (error, id) => {
      if (isRecentAuthRequired(error)) {
        requestRecentAuth(() => mutation.mutate(id))
        return
      }

      toast.error(formActionErrorMessage(error))
    },
  })

  return (
    <AlertDialog open={Boolean(apiKey)} onOpenChange={onOpenChange}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <SettingsFloat>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {apiKey ? `Revoke “${apiKey.name}”?` : 'Revoke this key?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Anything that uses it stops working right away. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={!hasCsrfToken || mutation.isPending || !apiKey}
              onClick={() => {
                if (apiKey) {
                  mutation.mutate(apiKey.id)
                }
              }}
            >
              {mutation.isPending ? 'Revoking...' : 'Revoke key'}
            </Button>
          </AlertDialogFooter>
        </SettingsFloat>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function CreatedAPIKeySecretDialog({
  result,
  onClose,
  onCloseAutoFocus,
}: {
  result?: CreateAPIKeyResponse
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const secret = result?.secret

  async function copySecret() {
    if (!secret) {
      return
    }

    try {
      await navigator.clipboard.writeText(secret)
      toast.success('Key copied')
    } catch {
      toast.error('Copy failed. Select the key and copy it yourself.')
    }
  }

  return (
    <Dialog
      open={Boolean(result)}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SettingsFloat>
          <DialogHeader>
            <DialogTitle>Copy your new key</DialogTitle>
            <DialogDescription>
              It is only shown now, and works like a password. Send it as{' '}
              <code>Authorization: Bearer &lt;secret&gt;</code>.
            </DialogDescription>
          </DialogHeader>

          {result && (
            <code className="secret" aria-label="Your new key">
              {result.secret}
            </code>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={copySecret}>
              <Copy aria-hidden="true" />
              Copy key
            </Button>
            <Button type="button" onClick={onClose}>
              Done
            </Button>
          </DialogFooter>
        </SettingsFloat>
      </DialogContent>
    </Dialog>
  )
}

function apiKeyFormDefaults(apiKey?: APIKey): APIKeyFormValues {
  return {
    name: apiKey?.name ?? '',
    actions: apiKey?.actions ?? [],
    not_before: isoToDateInput(apiKey?.not_before),
    expires_at: isoToDateInput(apiKey?.expires_at),
    ip_allowlist: (apiKey?.ip_allowlist ?? []).join('\n'),
  }
}

function createAPIKeyPayload(values: APIKeyFormValues) {
  return {
    name: values.name,
    actions: normalizeAPIKeyActions(values.actions),
    not_before: dateInputToISO(values.not_before),
    expires_at: dateInputToISO(values.expires_at),
    ip_allowlist: parseIPAllowlist(values.ip_allowlist),
  }
}

function updateAPIKeyPayload(values: APIKeyFormValues) {
  return {
    name: values.name,
    not_before: dateInputToISO(values.not_before),
    expires_at: dateInputToISO(values.expires_at),
    ip_allowlist: parseIPAllowlist(values.ip_allowlist),
  }
}

function parseIPAllowlist(value: string) {
  return value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function dateInputToISO(value: string) {
  if (!value) {
    return null
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function isoToDateInput(value?: string | null) {
  if (!value) {
    return ''
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)

  return localDate.toISOString().slice(0, 16)
}

function normalizeAPIKeyActions(actions: APIKeyAction[]) {
  const selected = new Set(actions)

  return apiKeyActionOrder.filter((action) => selected.has(action))
}

function normalizePermissionSelection(
  nextActions: APIKeyAction[],
  previousActions: APIKeyAction[],
) {
  const next = new Set(nextActions)
  const previous = new Set(previousActions)

  for (const resource of permissionResources) {
    const { read, write } = resource
    if (!write || !next.has(write) || next.has(read)) continue

    if (previous.has(write) && previous.has(read)) {
      next.delete(write)
    } else {
      next.add(read)
    }
  }

  return normalizeAPIKeyActions([...next])
}
