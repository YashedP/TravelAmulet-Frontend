import { describe, expect, test } from 'bun:test'

import {
  buildTimezoneOptions,
  filterTimezoneOptions,
  prioritizeTimezoneOptions,
} from '@/lib/timezones'

describe('timezone options', () => {
  test('includes canonical timezones, aliases, and UTC', () => {
    const options = buildTimezoneOptions()
    const values = new Set(options.map((option) => option.value))

    expect(values.has('America/New_York')).toBe(true)
    expect(values.has('US/Eastern')).toBe(true)
    expect(values.has('UTC')).toBe(true)
  })

  test('searches friendly metadata and normalized identifiers', () => {
    const options = buildTimezoneOptions()

    expect(
      filterTimezoneOptions(options, 'new york').some(
        (option) => option.value === 'America/New_York',
      ),
    ).toBe(true)
    expect(
      filterTimezoneOptions(options, 'america new_york').some(
        (option) => option.value === 'America/New_York',
      ),
    ).toBe(true)
    expect(
      filterTimezoneOptions(options, 'eastern time').some(
        (option) => option.value === 'America/New_York',
      ),
    ).toBe(true)
  })

  test('prioritizes the selected, detected, and UTC timezones', () => {
    const options = buildTimezoneOptions()
    const prioritized = prioritizeTimezoneOptions(
      options,
      'Europe/London',
      'Asia/Tokyo',
    )

    expect(prioritized.slice(0, 4).map((option) => option.value)).toEqual([
      'Europe/London',
      'Asia/Tokyo',
      'UTC',
      'Etc/UTC',
    ])
  })
})
