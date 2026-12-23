import { z } from 'zod'

import { normalizeEmailCode } from '@/lib/auth/email-code'

export const emailSchema = z.email()

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters.')
  .refine((password) => utf8ByteLength(password) <= 72, {
    message: 'Password must be at most 72 bytes.',
  })

export const authEmailSchema = z.object({
  email: emailSchema.max(254, 'Email must be at most 254 characters.'),
})

export const emailCodeSchema = z.object({
  code: z
    .string()
    .transform(normalizeEmailCode)
    .refine((code) => /^[0-9A-HJKMNP-TV-Z]{8}$/.test(code), {
      message: 'Enter the eight-character code from your email.',
    }),
})

export const passwordLoginSchema = authEmailSchema.extend({
  password: z.string().min(1, 'Enter your password.'),
})

export const resetPasswordSchema = z
  .object({
    new_password: passwordSchema,
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match.',
  })

export const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(100, 'Name must be at most 100 characters.'),
})

export const profileNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(100, 'Name must be at most 100 characters.'),
})

export const changeEmailSchema = z.object({
  email: emailSchema.max(255, 'Email must be at most 255 characters.'),
})

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    new_password: passwordSchema,
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match.',
  })

export const setPasswordSchema = resetPasswordSchema

export const recentAuthPasswordSchema = z.object({
  password: z.string().min(1, 'Enter your password.'),
})

export const deleteAccountSchema = z.object({
  delete_confirmation: z.literal('DELETE', {
    error: 'Type DELETE to confirm.',
  }),
})

export const apiKeyActions = [
  'account:read',
  'billing_subscription:read',
  'goals:read',
  'goals:write',
] as const

export const apiKeyFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a key name.')
    .max(100, 'Name must be at most 100 characters.'),
  actions: z
    .array(z.enum(apiKeyActions))
    .min(1, 'Choose at least one permission.'),
  not_before: z.string().refine(isEmptyOrDateInput, {
    message: 'Choose a valid start date.',
  }),
  expires_at: z.string().refine(isEmptyOrDateInput, {
    message: 'Choose a valid expiration date.',
  }),
  ip_allowlist: z.string(),
})

export const createGoalSchema = z.object({
  title: z.string().trim().min(1, 'Enter a goal title.'),
  description: z.string().trim(),
})

export const updateGoalSchema = createGoalSchema

export const updateGoalEntrySchema = z.object({
  note: z.string().trim().min(1, 'Enter a note.'),
  completed_at: z.date({
    error: 'Choose a completed date.',
  }),
})

function isEmptyOrDateInput(value: string) {
  return value === '' || !Number.isNaN(new Date(value).getTime())
}

export function utf8ByteLength(value: string) {
  return new TextEncoder().encode(value).length
}
