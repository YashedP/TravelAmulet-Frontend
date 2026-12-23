import { describe, expect, test } from 'bun:test'

import { ApiProblemError } from '@/lib/api/problem'
import { emailCodeSchema } from '@/lib/forms/schema'

import {
  emailChallengeTiming,
  isInvalidEmailCode,
  normalizeEmailCode,
} from './email-code'

describe('email code', () => {
  test('normalizes formatted, lowercase, and spaced input', () => {
    expect(normalizeEmailCode(' abcd-efgh ')).toBe('ABCDEFGH')
    expect(normalizeEmailCode('jkmn pqrs')).toBe('JKMNPQRS')
  })

  test('accepts the backend alphabet at exactly eight characters', () => {
    expect(emailCodeSchema.safeParse({ code: 'abcd-efgh' }).success).toBe(true)
    expect(emailCodeSchema.safeParse({ code: '0123-VWXY' }).success).toBe(true)
    expect(emailCodeSchema.safeParse({ code: 'ABC1234' }).success).toBe(false)
    expect(emailCodeSchema.safeParse({ code: 'ABC123456' }).success).toBe(false)
  })

  test.each(['I', 'L', 'O', 'U'])(
    'rejects ambiguous %s characters',
    (value) => {
      expect(
        emailCodeSchema.safeParse({ code: `ABC1234${value}` }).success,
      ).toBe(false)
    },
  )

  test('recognizes the uniform backend invalid-code problem', () => {
    const error = new ApiProblemError({
      type: 'about:blank',
      title: 'Invalid email code',
      status: 401,
      detail: 'The email code or challenge is invalid or expired.',
      code: 'invalid_email_code',
    })

    expect(isInvalidEmailCode(error)).toBe(true)
    expect(isInvalidEmailCode(new Error('network'))).toBe(false)
  })
})

describe('email challenge timing', () => {
  const now = Date.parse('2026-07-15T12:00:00Z')

  test('tracks active expiry and resend cooldowns', () => {
    expect(
      emailChallengeTiming({
        expiresAt: '2026-07-15T12:10:00Z',
        failedAttempts: 0,
        now,
        sentAt: now,
      }),
    ).toEqual({
      expired: false,
      exhausted: false,
      expiresInSeconds: 600,
      resendInSeconds: 60,
    })
  })

  test('marks expired and five-failure challenges as terminal', () => {
    expect(
      emailChallengeTiming({
        expiresAt: '2026-07-15T11:59:59Z',
        failedAttempts: 0,
        now,
        sentAt: now - 60_000,
      }).expired,
    ).toBe(true)
    expect(
      emailChallengeTiming({
        expiresAt: '2026-07-15T12:10:00Z',
        failedAttempts: 5,
        now,
        sentAt: now - 60_000,
      }).exhausted,
    ).toBe(true)
  })
})
