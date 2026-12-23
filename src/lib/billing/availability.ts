import type { SessionResponse } from '@/lib/api/types'

export function isBillingEnabled(session: SessionResponse | null | undefined) {
  return session?.public_config?.billing_enabled === true
}
