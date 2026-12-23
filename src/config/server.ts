import 'server-only'

import { siteConfig } from '@/config/site'
import { normalizeRequiredUrl } from '@/config/url'

export const serverConfig = {
  apiOrigin: resolveApiOrigin(),
} as const

function resolveApiOrigin() {
  const origin =
    process.env.SERVER_API_ORIGIN || siteConfig.apiBaseUrl || siteConfig.url

  return normalizeRequiredUrl(origin, 'SERVER_API_ORIGIN')
}
