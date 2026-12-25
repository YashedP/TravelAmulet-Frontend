export type ID = string
export type ISODateString = string

export type User = {
  id: ID
  email: string
  pending_email?: string | null
  created_at: ISODateString
  has_password: boolean
}

export type Profile = {
  id: ID
  user_id: ID
  name: string
  onboarded_at?: ISODateString | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type SubscriptionProvider = 'none' | 'stripe' | string
export type SessionPublicConfig = {
  app_name: string
  app_env: string
  app_url: string
  /** Missing while the owner has set no address, as in production. */
  support_email?: string
  google_oauth_enabled: boolean
  github_oauth_enabled: boolean
  /** Whether the API can send mail, such as sign-in codes. */
  email_enabled: boolean
}

export type RecentAuthState = {
  verified: boolean
  expires_at: ISODateString | null
}

export type SessionResponse = {
  authenticated: boolean
  requires_onboarding: boolean
  csrf_token: string
  user?: User
  profile?: Profile
  public_config: SessionPublicConfig
  recent_auth?: RecentAuthState
  refresh_required: boolean
}

export type StatusResponse = {
  status?: string
  message?: string
}

export type UrlResponse = {
  url: string
}

export type OAuthConnectStartResponse = {
  authorization_url: string
}

export type EmailRequest = {
  email: string
}

export type EmailChallengeResponse = {
  status: string
  challenge_id: ID
  expires_at: ISODateString
}

export type EmailCodeVerifyRequest = {
  code: string
}

export type PasswordLoginRequest = {
  email: string
  password: string
}

export type RecentAuthPasswordRequest = {
  password: string
}

export type ResetPasswordRequest = {
  new_password: string
  confirm_password: string
}

export type OnboardingRequest = {
  name: string
}

export type OAuthProvider = 'google' | 'github'

export type OAuthIdentity = {
  id: ID
  provider: OAuthProvider
  provider_email: string
  connected_at: ISODateString
  last_used_at?: ISODateString | null
}

export type SignInMethodsResponse = {
  password: {
    enabled: boolean
  }
  email_code: {
    email: string
  }
  oauth_identities: OAuthIdentity[]
}

export type AccountSession = {
  id: ID
  current: boolean
  status: 'active'
  user_agent: string
  ip_address: string
  created_at: ISODateString
  last_seen_at: ISODateString
  expires_at: ISODateString
}

export type AccountSessionListResponse = {
  items: AccountSession[] | null
}

export type APIKeyAction = 'account:read' | 'trips:read' | 'trips:write'

export type APIKeyStatus =
  'active' | 'revoked' | 'expired' | 'suspended' | string

export type APIKeyListStatus = 'active' | 'revoked' | 'all'
export type APIKeyAvailability =
  'active' | 'not_yet_valid' | 'expired' | 'suspended' | 'revoked'
export type APIKeyListAvailability = APIKeyAvailability | 'all'
export type APIKeySort = 'created_at' | 'name' | 'last_used_at' | 'expires_at'
export type APIKeySortDirection = 'asc' | 'desc'

export type APIKey = {
  id: ID
  name: string
  key_id: string
  key_prefix: string
  actions: APIKeyAction[]
  status: APIKeyStatus
  availability: APIKeyAvailability
  not_before?: ISODateString | null
  expires_at?: ISODateString | null
  revoked_at?: ISODateString | null
  revoked_reason?: string
  last_used_at?: ISODateString | null
  last_used_ip?: string
  last_used_user_agent?: string
  ip_allowlist?: string[] | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type APIKeyListResponse = {
  items: APIKey[] | null
  limit: number
  total_count: number
  page_start: number
  next_cursor?: string
  previous_cursor?: string
}

export type CreateAPIKeyRequest = {
  name: string
  actions: APIKeyAction[]
  not_before?: ISODateString | null
  expires_at?: ISODateString | null
  ip_allowlist?: string[]
}

export type CreateAPIKeyResponse = {
  api_key: APIKey
  secret: string
}

export type UpdateAPIKeyRequest = {
  name?: string
  not_before?: ISODateString | null
  expires_at?: ISODateString | null
  ip_allowlist?: string[]
}

export type ProfileNameRequest = {
  name: string
}

export type ChangeEmailRequest = {
  email: string
}

export type ChangePasswordRequest = {
  current_password: string
  new_password: string
  confirm_password: string
}

export type SetPasswordRequest = {
  new_password: string
  confirm_password: string
}

export type DeleteAccountRequest = {
  delete_confirmation: 'DELETE'
}

export type DocHeading = {
  id: string
  text: string
  level: number
}

export type DocPage = {
  title: string
  slug: string
  path: string
  order: number
  description: string
  content?: string
  html_content?: string
  headings?: DocHeading[]
  children?: DocPage[]
}

export type DocsResponse = {
  tree: DocPage
  page: DocPage
  prev_page?: DocPage
  next_page?: DocPage
}

export type LegalPage = {
  title: string
  slug: string
  html_content: string
  last_updated: string
}
