export const frontendPaths = {
  home: '/',
  docs: '/docs',
  docsPage: (slug: string) => `/docs/${slug}`,
  legalPage: (page: string) => `/legal/${page}`,
  auth: '/auth',
  authPassword: '/auth/password',
  authComplete: '/auth/complete',
  authRecentComplete: '/auth/recent/complete',
  authForgotPassword: '/auth/forgot-password',
  authOnboarding: '/auth/onboarding',
  authError: '/auth/error',
  authResetPassword: '/auth/reset-password',
  app: '/app',
  appDashboard: '/app/dashboard',
  appGoals: '/app/goals',
  appGoal: (id: string) => `/app/goals/${id}`,
  appSettings: '/app/settings',
  appSettingsApiCredentials: '/app/settings?tab=api-credentials',
  appBilling: '/app/billing',
} as const

export const backendOwnedPaths = {
  apiPrefix: '/v1',
  apiDocs: '/docs/api',
  googleOAuthStart: '/auth/google',
  googleOAuthCallback: '/auth/google/callback',
  githubOAuthStart: '/auth/github',
  githubOAuthCallback: '/auth/github/callback',
  paymentWebhook: (provider: string) => `/webhooks/payment/${provider}`,
} as const

const apiPrefix = backendOwnedPaths.apiPrefix

export const apiPaths = {
  session: {
    current: `${apiPrefix}/session`,
  },
  auth: {
    emailChallenges: `${apiPrefix}/auth/email-challenges`,
    emailChallengeVerify: (id: string) =>
      `${apiPrefix}/auth/email-challenges/${id}/verify`,
    password: `${apiPrefix}/auth/password`,
    recentPassword: `${apiPrefix}/auth/recent/password`,
    recentEmailChallenges: `${apiPrefix}/auth/recent/email-challenges`,
    recentEmailChallengeVerify: (id: string) =>
      `${apiPrefix}/auth/recent/email-challenges/${id}/verify`,
    recentOAuth: (provider: string) =>
      `${apiPrefix}/auth/recent/oauth/${provider}`,
    passwordResetEmailChallenges: `${apiPrefix}/auth/password-reset/email-challenges`,
    passwordResetEmailChallengeVerify: (id: string) =>
      `${apiPrefix}/auth/password-reset/email-challenges/${id}/verify`,
    resetPassword: `${apiPrefix}/auth/reset-password`,
    onboarding: `${apiPrefix}/auth/onboarding`,
    logout: `${apiPrefix}/auth/logout`,
    refresh: `${apiPrefix}/auth/refresh`,
  },
  account: {
    emailChallenges: `${apiPrefix}/account/email-challenges`,
    emailChallengeVerify: (id: string) =>
      `${apiPrefix}/account/email-challenges/${id}/verify`,
    password: `${apiPrefix}/account/password`,
    setPassword: `${apiPrefix}/account/password/set`,
    avatar: `${apiPrefix}/account/avatar`,
    delete: `${apiPrefix}/account`,
    sessions: `${apiPrefix}/account/sessions`,
    session: (id: string) => `${apiPrefix}/account/sessions/${id}`,
    apiKeys: `${apiPrefix}/account/api-keys`,
    apiKey: (id: string) => `${apiPrefix}/account/api-keys/${id}`,
    signInMethods: `${apiPrefix}/account/sign-in-methods`,
    oauthConnect: (provider: string) =>
      `${apiPrefix}/account/oauth/${provider}/connect`,
    oauthIdentity: (provider: string) =>
      `${apiPrefix}/account/oauth/${provider}`,
  },
  profile: {
    name: `${apiPrefix}/profile/name`,
  },
  goals: {
    list: `${apiPrefix}/goals`,
    detail: (id: string) => `${apiPrefix}/goals/${id}`,
    completeEntry: (goalId: string, step: number) =>
      `${apiPrefix}/goals/${goalId}/entries/${step}/complete`,
    entry: (goalId: string, step: number) =>
      `${apiPrefix}/goals/${goalId}/entries/${step}`,
  },
  billing: {
    subscription: `${apiPrefix}/billing/subscription`,
    checkout: `${apiPrefix}/billing/checkout`,
    portal: `${apiPrefix}/billing/portal`,
  },
  content: {
    docs: `${apiPrefix}/content/docs`,
    docsPage: (path: string) => `${apiPrefix}/content/docs/${path}`,
    legalPage: (page: string) => `${apiPrefix}/content/legal/${page}`,
  },
} as const
