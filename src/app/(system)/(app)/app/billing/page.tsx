import { BillingView } from '@/components/billing/billing-view'
import { frontendPaths } from '@/config/paths'
import { buildPageMetadata } from '@/lib/metadata'

export const metadata = buildPageMetadata({
  title: 'Billing',
  description: 'Manage your subscription and billing.',
  path: frontendPaths.appBilling,
})

export default function BillingPage() {
  return <BillingView />
}
