import {
  keepPreviousData,
  queryOptions,
  type QueryClient,
} from '@tanstack/react-query'

import { apiPaths } from '@/config/paths'

import {
  apiEmpty,
  apiGet,
  apiJson,
  apiMergePatch,
  apiMultipart,
} from './client'
import type {
  AccountSessionListResponse,
  APIKey,
  APIKeyListAvailability,
  APIKeyListResponse,
  APIKeySort,
  APIKeySortDirection,
  ChangeEmailRequest,
  ChangePasswordRequest,
  CreateAPIKeyRequest,
  CreateAPIKeyResponse,
  DeleteAccountRequest,
  EmailChallengeResponse,
  EmailCodeVerifyRequest,
  OAuthConnectStartResponse,
  OAuthProvider,
  Profile,
  ProfileNameRequest,
  SetPasswordRequest,
  SignInMethodsResponse,
  UpdateAPIKeyRequest,
  User,
} from './types'

export const accountApiPaths = apiPaths.account
export const profileApiPaths = apiPaths.profile

export const accountQueryKeys = {
  all: ['account'] as const,
  user: (userId: string) => ['account', userId] as const,
  signInMethods: (userId: string) =>
    ['account', userId, 'sign_in_methods'] as const,
  sessions: (userId: string) => ['account', userId, 'sessions'] as const,
  apiKeys: (userId: string) => ['account', userId, 'api_keys'] as const,
  apiKeysList: (userId: string, params: APIKeyListParams) =>
    ['account', userId, 'api_keys', params] as const,
  avatar: ['account', 'avatar'] as const,
  avatarVersion: (userId: string) =>
    ['account', userId, 'avatar_version'] as const,
} as const

export const accountStaleTimes = {
  signInMethods: 60_000,
  sessions: 30_000,
  apiKeys: 30_000,
} as const

export function patchSignInMethodsEmail(
  queryClient: QueryClient,
  userId: string,
  email: string,
) {
  queryClient.setQueryData<SignInMethodsResponse>(
    accountQueryKeys.signInMethods(userId),
    (methods) => {
      if (!methods) {
        return methods
      }

      return {
        ...methods,
        email_code: {
          ...methods.email_code,
          email,
        },
      }
    },
  )
}

type AccountGetOptions = {
  signal?: AbortSignal
}

export type APIKeyListParams = {
  availability: APIKeyListAvailability
  search: string
  sort: APIKeySort
  direction: APIKeySortDirection
  limit: number
  cursor: string
}

type CsrfTokenSource =
  | string
  | null
  | undefined
  | (() => string | null | undefined | Promise<string | null | undefined>)

export function updateProfileName(
  body: ProfileNameRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiMergePatch<Profile, ProfileNameRequest>(apiPaths.profile.name, {
    body,
    csrfToken,
  })
}

export function startAccountEmailChallenge(
  body: ChangeEmailRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<EmailChallengeResponse, ChangeEmailRequest>(
    apiPaths.account.emailChallenges,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function verifyAccountEmailChallenge(
  id: string,
  body: EmailCodeVerifyRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<User, EmailCodeVerifyRequest>(
    apiPaths.account.emailChallengeVerify(id),
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function changeAccountPassword(
  body: ChangePasswordRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty(apiPaths.account.password, {
    method: 'POST',
    body,
    csrfToken,
  })
}

export function setAccountPassword(
  body: SetPasswordRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty(apiPaths.account.setPassword, {
    method: 'POST',
    body,
    csrfToken,
  })
}

export function removeAccountPassword(csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.account.password, {
    method: 'DELETE',
    csrfToken,
  })
}

export function signInMethodsQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: accountQueryKeys.signInMethods(userId ?? 'anonymous'),
    queryFn: ({ signal }) => getSignInMethods({ signal }),
    enabled: Boolean(userId),
    staleTime: accountStaleTimes.signInMethods,
    refetchOnWindowFocus: false,
  })
}

export function accountSessionsQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: accountQueryKeys.sessions(userId ?? 'anonymous'),
    queryFn: ({ signal }) => listAccountSessions({ signal }),
    enabled: Boolean(userId),
    staleTime: accountStaleTimes.sessions,
    refetchOnWindowFocus: false,
  })
}

export function apiKeysQueryOptions(
  userId: string | undefined,
  params: APIKeyListParams,
  enabled = true,
) {
  const queryUserId = userId ?? 'anonymous'

  return queryOptions({
    queryKey: accountQueryKeys.apiKeysList(queryUserId, params),
    queryFn: ({ signal }) => listAPIKeys(params, { signal }),
    enabled: Boolean(userId) && enabled,
    staleTime: accountStaleTimes.apiKeys,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

export function avatarVersionQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: accountQueryKeys.avatarVersion(userId ?? 'anonymous'),
    queryFn: () => null as number | null,
    enabled: Boolean(userId),
    initialData: null as number | null,
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

export function avatarVersion(queryClient: QueryClient, userId: string) {
  return queryClient.getQueryData<number | null>(
    accountQueryKeys.avatarVersion(userId),
  )
}

export function bumpAvatarVersion(queryClient: QueryClient, userId: string) {
  const nextVersion = Date.now()

  queryClient.setQueryData(accountQueryKeys.avatarVersion(userId), nextVersion)

  return nextVersion
}

export function getSignInMethods(options: AccountGetOptions = {}) {
  return apiGet<SignInMethodsResponse>(apiPaths.account.signInMethods, {
    signal: options.signal,
  })
}

export async function listAccountSessions(options: AccountGetOptions = {}) {
  const response = await apiGet<AccountSessionListResponse>(
    apiPaths.account.sessions,
    {
      signal: options.signal,
    },
  )

  return {
    ...response,
    items: response.items ?? [],
  }
}

export async function listAPIKeys(
  params: APIKeyListParams,
  options: AccountGetOptions = {},
) {
  const searchParams = new URLSearchParams({
    availability: params.availability,
    sort: params.sort,
    direction: params.direction,
    limit: String(params.limit),
  })
  if (params.search.trim()) {
    searchParams.set('search', params.search.trim())
  }
  if (params.cursor) {
    searchParams.set('cursor', params.cursor)
  }
  const response = await apiGet<APIKeyListResponse>(
    `${apiPaths.account.apiKeys}?${searchParams.toString()}`,
    {
      signal: options.signal,
    },
  )

  return {
    ...response,
    items: response.items ?? [],
    next_cursor: response.next_cursor || undefined,
    previous_cursor: response.previous_cursor || undefined,
  }
}

export function createAPIKey(
  body: CreateAPIKeyRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiJson<CreateAPIKeyResponse, CreateAPIKeyRequest>(
    apiPaths.account.apiKeys,
    {
      method: 'POST',
      body,
      csrfToken,
    },
  )
}

export function updateAPIKey(
  id: string,
  body: UpdateAPIKeyRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiMergePatch<APIKey, UpdateAPIKeyRequest>(
    apiPaths.account.apiKey(id),
    {
      body,
      csrfToken,
    },
  )
}

export function revokeAPIKey(id: string, csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.account.apiKey(id), {
    method: 'DELETE',
    csrfToken,
  })
}

export function deleteAccountSession(id: string, csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.account.session(id), {
    method: 'DELETE',
    csrfToken,
  })
}

export async function connectOAuthProvider(
  provider: OAuthProvider,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty<OAuthConnectStartResponse>(
    apiPaths.account.oauthConnect(provider),
    {
      method: 'POST',
      csrfToken,
    },
  )
}

export function disconnectOAuthProvider(
  provider: OAuthProvider,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty(apiPaths.account.oauthIdentity(provider), {
    method: 'DELETE',
    csrfToken,
  })
}

export function uploadAvatar(file: File, csrfToken: CsrfTokenSource) {
  const formData = new FormData()
  formData.set('avatar', file)

  return apiMultipart(apiPaths.account.avatar, {
    method: 'POST',
    formData,
    csrfToken,
  })
}

export function deleteAvatar(csrfToken: CsrfTokenSource) {
  return apiEmpty(apiPaths.account.avatar, {
    method: 'DELETE',
    csrfToken,
  })
}

export function deleteAccount(
  body: DeleteAccountRequest,
  csrfToken: CsrfTokenSource,
) {
  return apiEmpty<void, DeleteAccountRequest>(apiPaths.account.delete, {
    method: 'DELETE',
    body,
    csrfToken,
  })
}
