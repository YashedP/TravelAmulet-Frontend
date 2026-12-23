import { hasProblemCode } from '@/lib/api/problem'

export const emailCodeLength = 8
export const emailCodeMaxFailures = 5
export const emailCodeResendDelayMs = 60_000
export const emailCodeInputPattern = '^[0-9A-HJ-KM-NP-TV-Za-hj-km-np-tv-z]*$'
export const invalidEmailCodeMessage =
  'That code is invalid or expired. Try again.'

export function normalizeEmailCode(value: string) {
  return value.toUpperCase().replace(/[\s-]/g, '')
}

export function isInvalidEmailCode(error: unknown) {
  return hasProblemCode(error, 'invalid_email_code')
}

export function emailChallengeTiming(input: {
  expiresAt: string
  failedAttempts: number
  now: number
  sentAt: number
}) {
  const expiresAt = new Date(input.expiresAt).getTime()
  const hasValidExpiry = Number.isFinite(expiresAt)
  const expiresInSeconds = hasValidExpiry
    ? Math.max(0, Math.ceil((expiresAt - input.now) / 1_000))
    : 0
  const resendInSeconds = Math.max(
    0,
    Math.ceil((input.sentAt + emailCodeResendDelayMs - input.now) / 1_000),
  )

  return {
    expired: !hasValidExpiry || expiresInSeconds === 0,
    exhausted: input.failedAttempts >= emailCodeMaxFailures,
    expiresInSeconds,
    resendInSeconds,
  }
}
