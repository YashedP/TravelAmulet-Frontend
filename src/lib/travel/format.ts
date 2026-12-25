import type {
  ApiAdvisory,
  ApiClimate,
  ApiMonth,
  ApiPlace,
} from '@/lib/api/travel-types'

export const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

/** A month's name, or the whole year when none is chosen. */
export function monthLabel(month: number | null) {
  return month === null ? 'Whole year' : (monthNames[month] ?? '')
}

const anyMonth = new RegExp(`\\b(${monthNames.join('|')})\\b`)

/** The same words with the longest month's name in the place of theirs. */
export function withWidest(text: string) {
  return text.replace(anyMonth, 'September')
}

export function fahrenheit(celsius: number) {
  return Math.round((celsius * 9) / 5 + 32)
}

export function wetDaysLabel(days: number) {
  return days === 1 ? '1 wet day' : `${days} wet days`
}

/**
 * The climate in words. For one month: "90°F days, 74°F nights, 12 wet days".
 * For the whole year: "Days from 26°F in January to 64°F in July".
 */
export function climateLine({ months }: ApiClimate, month: number | null) {
  const one = month === null ? undefined : months[month]
  if (one)
    return `${fahrenheit(one.high_c)}°F days, ${fahrenheit(one.low_c)}°F nights, ${wetDaysLabel(one.wet_days)}`
  const at = (pick: (a: ApiMonth, b: ApiMonth) => boolean) =>
    months.reduce(
      (best, weather, index) => (pick(weather, months[best]!) ? index : best),
      0,
    )
  const coldest = at((a, b) => a.high_c < b.high_c)
  const warmest = at((a, b) => a.high_c > b.high_c)
  return `Days from ${fahrenheit(months[coldest]!.high_c)}°F in ${monthNames[coldest]} to ${fahrenheit(months[warmest]!.high_c)}°F in ${monthNames[warmest]}`
}

export function advisoryLabel({ level, label }: ApiAdvisory) {
  return `Level ${level}: ${label.charAt(0)}${label.slice(1).toLowerCase()}`
}

const day = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDay(value: string) {
  return day.format(new Date(value))
}

const clock = new Intl.DateTimeFormat('en', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
})

export function formatTime(value: string) {
  return `${clock.format(new Date(value))} UTC`
}

const localClock = new Intl.DateTimeFormat('en', {
  hour: 'numeric',
  minute: '2-digit',
})

/** In the visitor's own time zone, so only for text the browser writes. */
export function formatLocalTime(value: string | number) {
  return localClock.format(new Date(value))
}

const localDay = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'long',
})

/** `Answered today at 3:42 PM`, or with the date when it is older. */
export function formatAnswered(value: string, now = new Date()) {
  const at = new Date(value)
  const day =
    at.toDateString() === now.toDateString() ? 'today' : localDay.format(at)
  return `Answered ${day} at ${localClock.format(at)}`
}

/** Until when the API gives an answer. An API that does not say keeps it for three days. */
export function formatKeptUntil(expires: string | undefined) {
  return expires
    ? `It works until ${localDay.format(new Date(expires))}.`
    : 'It works for three days.'
}

/** The path of headings, `Get in > By plane`, as it is read. */
export function sectionLabel(section: string) {
  return section.replaceAll(' > ', ' / ')
}

/** How much longer or shorter an edit made its article. */
export function formatBytes(bytes: number) {
  if (bytes === 0) return 'same length'
  const amount = Math.abs(bytes)
  return `${amount.toLocaleString('en')} ${amount === 1 ? 'byte' : 'bytes'} ${bytes < 0 ? 'removed' : 'added'}`
}

/** The town whose weather stands for a larger place, when it is another one. */
export function climateSpot({ name, climate }: ApiPlace) {
  return climate?.at && climate.at !== name ? climate.at : undefined
}
