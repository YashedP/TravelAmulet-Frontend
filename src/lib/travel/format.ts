import type {
  Advisory,
  Answer,
  Citation,
  Climate,
  MonthWeather,
} from '@/fixtures/travel'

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
export function climateLine({ months }: Climate, month: number | null) {
  const one = month === null ? undefined : months[month]
  if (one)
    return `${fahrenheit(one.highC)}°F days, ${fahrenheit(one.lowC)}°F nights, ${wetDaysLabel(one.wetDays)}`
  const at = (pick: (a: MonthWeather, b: MonthWeather) => boolean) =>
    months.reduce(
      (best, weather, index) => (pick(weather, months[best]!) ? index : best),
      0,
    )
  const coldest = at((a, b) => a.highC < b.highC)
  const warmest = at((a, b) => a.highC > b.highC)
  return `Days from ${fahrenheit(months[coldest]!.highC)}°F in ${monthNames[coldest]} to ${fahrenheit(months[warmest]!.highC)}°F in ${monthNames[warmest]}`
}

export function advisoryLabel({ level, label }: Advisory) {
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

export function formatBytes(bytes: number) {
  const amount = Math.abs(bytes).toLocaleString('en')
  return `${amount} characters ${bytes < 0 ? 'removed' : 'added'}`
}

/** The passage split around the quoted words. */
export function splitQuote(text: string, quote: string) {
  const at = text.indexOf(quote)
  if (!quote || at < 0) return { before: text, quote: '', after: '' }
  return {
    before: text.slice(0, at),
    quote,
    after: text.slice(at + quote.length),
  }
}

/**
 * What stands for a match in the list: the words that matched, or the start of
 * the passage when search knows the passage and not the words.
 */
export function excerpt(text: string, quote: string) {
  if (quote) return `“${quote}”`
  if (text.length <= 180) return `“${text}”`
  return `“${text.slice(0, text.lastIndexOf(' ', 180))}…”`
}

/**
 * What search alone can show for a place: up to three passages that matched,
 * with the words that did. Nothing here needs the model.
 */
export function matchesFor(answer: Answer, place: string): Citation[] {
  const entry = answer.places.find((item) => item.place === place)
  const seen = new Set<string>()
  return (entry?.claims ?? [])
    .map((claim) => claim.cite)
    .filter(({ passage }) => !seen.has(passage) && seen.add(passage))
    .slice(0, 3)
}
