import type { MonthWeather, Place } from '@/fixtures/travel'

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

export function fahrenheit(celsius: number) {
  return Math.round((celsius * 9) / 5 + 32)
}

export function monthWeather(place: Place, month: number): MonthWeather {
  const weather = place.weather[month]
  if (!weather) throw new RangeError(`No month ${month}`)
  return weather
}

export function wetDaysLabel(days: number) {
  return days === 1 ? '1 wet day' : `${days} wet days`
}

/** "90°F days, 74°F nights, 12 wet days" */
export function weatherLine(place: Place, month: number) {
  const { highC, lowC, wetDays } = monthWeather(place, month)
  return `${fahrenheit(highC)}°F days, ${fahrenheit(lowC)}°F nights, ${wetDaysLabel(wetDays)}`
}

export function advisoryLine(place: Place) {
  const { level, label } = place.advisory
  return `Level ${level}: ${label.charAt(0)}${label.slice(1).toLowerCase()}`
}

const date = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDay(value: string) {
  return date.format(new Date(value))
}

export function formatBytes(bytes: number) {
  const amount = Math.abs(bytes).toLocaleString('en')
  return `${amount} characters ${bytes < 0 ? 'removed' : 'added'}`
}

/** The passage split around the quoted words. */
export function splitQuote(text: string, quote: string) {
  const at = text.indexOf(quote)
  if (at < 0) return { before: text, quote: '', after: '' }
  return {
    before: text.slice(0, at),
    quote,
    after: text.slice(at + quote.length),
  }
}
