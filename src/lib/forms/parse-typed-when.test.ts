import { expect, test } from 'bun:test'

import {
  applyTypedWhen,
  clock12,
  labelWhen,
  parseTyped,
  parseWhen,
} from './parse-typed-when'

const today = new Date(2026, 6, 25)

test.each([
  ['dec', { m: 11 }],
  ['dec 12', { m: 11, d: 12 }],
  ['dec 12 2027 4pm', { y: 2027, m: 11, d: 12, h: 16, i: 0 }],
  ['3/5', { m: 2, d: 5 }],
  ['today', { y: 2026, m: 6, d: 25 }],
  ['tomorrow', { y: 2026, m: 6, d: 26 }],
  ['2027-12-12 16:45', { y: 2027, m: 11, d: 12, h: 16, i: 45 }],
  ['5.4.27', { y: 2027, m: 4, d: 4 }],
  ['12 AM, December 12, 2027', { y: 2027, m: 11, d: 12, h: 0, i: 0 }],
  ['12:30 p.m. December 12', { m: 11, d: 12, h: 12, i: 30 }],
  ['not a date', {}],
  ['', {}],
] as const)('ports loose text parsing: %s', (text, expected) => {
  expect(parseTyped(text, false, today)).toEqual(expected)
})

test('uses the supplied local date and rolls tomorrow into the next year', () => {
  expect(parseTyped('tomorrow', false, new Date(2027, 11, 31))).toEqual({
    y: 2028,
    m: 0,
    d: 1,
  })
})

test.each([
  ['4pm', { h: 16, i: 0 }],
  ['09:35', { h: 9, i: 35 }],
  ['23', { h: 23, i: 0 }],
  ['0', { h: 0, i: 0 }],
  ['24', {}],
  ['nonsense', {}],
] as const)('parses a time on its own: %s', (text, expected) => {
  expect(parseTyped(text, true, today)).toEqual(expected)
})

test('partial text moves the month without replacing a selected date', () => {
  expect(
    applyTypedWhen('dec', 'date', '2026-07-25', { y: 2026, m: 6 }, today),
  ).toMatchObject({ value: '2026-07-25', view: { y: 2026, m: 11 } })
})

test('a day picked before time defaults to 9 AM and clamps to the month length', () => {
  expect(
    applyTypedWhen(
      'feb 31 2027',
      'datetime-local',
      '',
      { y: 2026, m: 6 },
      today,
    ).value,
  ).toBe('2027-02-28T09:00')
  expect(
    applyTypedWhen('feb 31 2028', 'date', '', { y: 2026, m: 6 }, today).value,
  ).toBe('2028-02-29')
})

test('invalid text preserves the previous value', () => {
  for (const type of ['date', 'time', 'datetime-local']) {
    const previous =
      type === 'time'
        ? '16:30'
        : type === 'date'
          ? '2027-12-12'
          : '2027-12-12T16:30'
    expect(
      applyTypedWhen('nonsense', type, previous, { y: 2027, m: 11 }, today)
        .value,
    ).toBe(previous)
  }
})

test('native formatting uses the mock copy and unambiguous noon/midnight', () => {
  expect(parseWhen('2027-12-12T16:30')).toEqual({
    y: 2027,
    m: 11,
    d: 12,
    h: 16,
    i: 30,
  })
  expect(labelWhen({ type: 'date', value: '2027-12-12' })).toBe('Dec 12, 2027')
  expect(labelWhen({ type: 'datetime-local', value: '2027-12-12T16:30' })).toBe(
    'Dec 12, 2027, 4:30 PM',
  )
  expect(labelWhen({ type: 'time', value: '' })).toBe('')
  expect(clock12(0, 0)).toBe('12:00 AM')
  expect(clock12(12, 0)).toBe('12:00 PM')
})
