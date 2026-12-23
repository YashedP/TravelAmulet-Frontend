import { describe, expect, test } from 'bun:test'

import { passwordSchema, utf8ByteLength } from './schema'

describe('passwordSchema byte limit', () => {
  test('accepts 72 ASCII bytes and rejects 73', () => {
    expect(passwordSchema.safeParse('a'.repeat(72)).success).toBe(true)
    expect(passwordSchema.safeParse('a'.repeat(73)).success).toBe(false)
  })

  test('counts multibyte UTF-8 input by bytes', () => {
    expect(utf8ByteLength('é'.repeat(36))).toBe(72)
    expect(passwordSchema.safeParse('é'.repeat(36)).success).toBe(true)
    expect(passwordSchema.safeParse('é'.repeat(37)).success).toBe(false)
  })

  test('retains the 12-character minimum', () => {
    expect(passwordSchema.safeParse('short').success).toBe(false)
  })
})
