import { frontendPaths } from '@/config/paths'
import type {
  BillingCheckoutInterval,
  BillingCheckoutPlan,
} from '@/lib/api/types'

const purchaseIntentCookieName = 'law100_purchase_intent'
const purchaseIntentLifetimeSeconds = 30 * 60

export type PurchaseIntent = {
  plan: BillingCheckoutPlan
  interval: BillingCheckoutInterval
  expires_at: number
}

export type PurchaseSelection = Pick<PurchaseIntent, 'plan' | 'interval'>

type SearchParamsReader = {
  get(name: string): string | null
}

export function purchaseSelectionFromSearchParams(
  searchParams: SearchParamsReader,
) {
  return parsePurchaseSelection(
    searchParams.get('plan'),
    searchParams.get('interval'),
  )
}

export function parsePurchaseSelection(
  plan: string | null | undefined,
  interval: string | null | undefined,
): PurchaseSelection | undefined {
  if (!isBillingCheckoutPlan(plan) || !isBillingCheckoutInterval(interval)) {
    return undefined
  }

  return { plan, interval }
}

export function purchaseAuthPath(selection: PurchaseSelection) {
  return withPurchaseSelection(frontendPaths.auth, selection)
}

export function purchaseBillingPath(selection: PurchaseSelection) {
  return withPurchaseSelection(frontendPaths.appBilling, selection)
}

export function writePurchaseIntent(selection: PurchaseSelection) {
  if (!canUseDocumentCookies()) {
    return
  }

  const intent: PurchaseIntent = {
    ...selection,
    expires_at: Date.now() + purchaseIntentLifetimeSeconds * 1_000,
  }
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''

  document.cookie = `${purchaseIntentCookieName}=${encodeURIComponent(
    JSON.stringify(intent),
  )}; Max-Age=${purchaseIntentLifetimeSeconds}; Path=/; SameSite=Lax${secure}`
}

export function readPurchaseIntent() {
  if (!canUseDocumentCookies()) {
    return undefined
  }

  const value = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${purchaseIntentCookieName}=`))
    ?.slice(purchaseIntentCookieName.length + 1)

  const intent = parsePurchaseIntentCookie(value)

  if (!intent || intent.expires_at <= Date.now()) {
    clearPurchaseIntent()
    return undefined
  }

  return intent
}

export function consumePurchaseIntent() {
  const intent = readPurchaseIntent()

  if (intent) {
    clearPurchaseIntent()
  }

  return intent
}

export function clearPurchaseIntent() {
  if (!canUseDocumentCookies()) {
    return
  }

  const secure = window.location.protocol === 'https:' ? '; Secure' : ''

  document.cookie = `${purchaseIntentCookieName}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
}

export function parsePurchaseIntentCookie(value: string | undefined) {
  if (!value) {
    return undefined
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(value),
    ) as Partial<PurchaseIntent>
    const selection = parsePurchaseSelection(parsed.plan, parsed.interval)

    if (!selection || typeof parsed.expires_at !== 'number') {
      return undefined
    }

    return {
      ...selection,
      expires_at: parsed.expires_at,
    }
  } catch {
    return undefined
  }
}

function withPurchaseSelection(path: string, selection: PurchaseSelection) {
  const searchParams = new URLSearchParams({
    plan: selection.plan,
    interval: selection.interval,
  })

  return `${path}?${searchParams.toString()}`
}

function isBillingCheckoutPlan(
  value: string | null | undefined,
): value is BillingCheckoutPlan {
  return value === 'pro' || value === 'enterprise'
}

function isBillingCheckoutInterval(
  value: string | null | undefined,
): value is BillingCheckoutInterval {
  return value === 'monthly' || value === 'yearly'
}

function canUseDocumentCookies() {
  return typeof document !== 'undefined' && typeof window !== 'undefined'
}
