// Human date formatting shared by product surfaces.
// Replaces raw `toLocaleString()` output such as "7/25/2026, 4:00:00 PM".

function parts(timeZone?: string) {
  return {
    day: new Intl.DateTimeFormat(undefined, {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    time: new Intl.DateTimeFormat(undefined, {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
    }),
    key: new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }),
  }
}

/** "2:06 PM" */
export function formatClockTime(
  value: string | number | Date,
  timeZone?: string,
) {
  return parts(timeZone).time.format(new Date(value))
}

/**
 * "Today 2:06 PM", "Tomorrow 9:00 AM", or "Sun, Jul 26, 9:00 AM".
 * Dates in another year also carry the year.
 */
export function formatSmartDateTime(
  value: string | number | Date,
  timeZone?: string,
  now: number = Date.now(),
) {
  const date = new Date(value)
  const f = parts(timeZone)
  const today = f.key.format(new Date(now))
  const tomorrow = f.key.format(new Date(now + 86_400_000))
  const key = f.key.format(date)
  const time = f.time.format(date)
  if (key === today) return `Today ${time}`
  if (key === tomorrow) return `Tomorrow ${time}`
  if (key.slice(0, 4) !== today.slice(0, 4)) {
    return `${new Intl.DateTimeFormat(undefined, {
      timeZone,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date)}, ${time}`
  }
  return `${f.day.format(date)}, ${time}`
}

/** "Jul 25, 2026, 4:00 PM" */
export function formatFullDateTime(
  value: string | number | Date,
  timeZone?: string,
) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}
