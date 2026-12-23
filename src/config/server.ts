import 'server-only'

import { siteConfig } from '@/config/site'
import { normalizeRequiredUrl } from '@/config/url'

export const serverConfig = {
  apiOrigin: resolveApiOrigin(),
  /**
   * Whether the API can send sign-in codes. Its session reply does not say, so
   * the deployment does: `EMAIL_SIGN_IN=off` until a mail key is set there.
   */
  emailSignIn: process.env.EMAIL_SIGN_IN !== 'off',
} as const

function resolveApiOrigin() {
  const origin =
    process.env.SERVER_API_ORIGIN || siteConfig.apiBaseUrl || siteConfig.url

  return normalizeRequiredUrl(origin, 'SERVER_API_ORIGIN')
}
